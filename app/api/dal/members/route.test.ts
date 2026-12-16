// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createClient } from '@libsql/client';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as schema from '@/db/schema';
import { claimInvite, createInvite, findOpenInvite, recordInviteUser } from '@/platform/auth/invites';

const dir = mkdtempSync(path.join(tmpdir(), 'prismos-member-routes-'));
const client = createClient({ url: `file:${path.join(dir, 'routes.db')}` });
const db = drizzle(client, { schema });

vi.mock('@/db/client', () => ({ getDb: () => db }));
vi.mock('@/app/api/dal/_helpers', () => ({
  requirePermission: async () => ({ user: { userId: 'director-1', role: 'director' }, error: null }),
}));

import { DELETE, PATCH } from './[id]/route';
import { GET } from './route';

const list = async () => (await (await GET(new Request('http://localhost/api/dal/members'))).json()) as { id: string; role: string }[];
const patch = (id: string, body: unknown) =>
  PATCH(new Request(`http://localhost/api/dal/members/${id}`, { method: 'PATCH', body: JSON.stringify(body) }), { params: Promise.resolve({ id }) });
const remove = (id: string) => DELETE(new Request(`http://localhost/api/dal/members/${id}`, { method: 'DELETE' }), { params: Promise.resolve({ id }) });

const at = (minute: number) => new Date(Date.UTC(2026, 11, 14, 12, minute));

beforeAll(async () => {
  await client.execute('PRAGMA foreign_keys = ON');
  await migrate(db, { migrationsFolder: path.resolve(process.cwd(), 'drizzle') });
  await db.insert(schema.user).values([
    { id: 'director-1', name: 'Dana Director', email: 'director@example.test', role: 'director', twoFactorEnabled: true, emailVerified: false, createdAt: at(0), updatedAt: at(0) },
    { id: 'evaluator-1', name: 'Eve Evaluator', email: 'evaluator@example.test', role: 'evaluator', emailVerified: false, createdAt: at(1), updatedAt: at(1) },
  ]);
});

afterAll(() => {
  client.close();
  rmSync(dir, { recursive: true, force: true });
});

// D-19: a director sees who has joined, changes a member's role and removes a member.
describe('/api/dal/members', () => {
  it('lists every member, oldest first, with role and whether two-factor is on', async () => {
    expect(await list()).toEqual([
      { id: 'director-1', name: 'Dana Director', email: 'director@example.test', role: 'director', twoFactorEnabled: true, createdAt: at(0).getTime(), you: true },
      { id: 'evaluator-1', name: 'Eve Evaluator', email: 'evaluator@example.test', role: 'evaluator', twoFactorEnabled: false, createdAt: at(1).getTime(), you: false },
    ]);
  });

  it("changes another member's role, never the director's own, and refuses an unknown role or member", async () => {
    expect((await patch('evaluator-1', { role: 'viewer' })).status).toBe(200);
    expect((await list()).find((member) => member.id === 'evaluator-1')).toMatchObject({ role: 'viewer' });

    expect((await patch('director-1', { role: 'viewer' })).status).toBe(409);
    expect((await patch('evaluator-1', { role: 'owner' })).status).toBe(400);
    expect((await patch('nobody', { role: 'viewer' })).status).toBe(404);
  });

  it('removes a member with their sessions, and the invite they used stays used', async () => {
    const invite = await createInvite(db, 'viewer', 'director-1');
    await claimInvite(db, invite.token);
    await db.insert(schema.user).values({ id: 'viewer-2', name: 'Vic Viewer', email: 'viewer@example.test', role: 'viewer', emailVerified: false, createdAt: at(2), updatedAt: at(2) });
    await recordInviteUser(db, invite.token, 'viewer-2');
    await db.insert(schema.session).values({ id: 's1', userId: 'viewer-2', token: 't1', expiresAt: at(59), createdAt: at(2), updatedAt: at(2) });

    expect((await remove('viewer-2')).status).toBe(200);
    expect((await list()).map((member) => member.id)).toEqual(['director-1', 'evaluator-1']);
    expect(await db.select().from(schema.session).where(eq(schema.session.userId, 'viewer-2'))).toEqual([]);
    // Unlinked from the removed account, the used invite must not open again.
    expect(await findOpenInvite(db, invite.token, Date.now() + 120_000)).toBeNull();

    expect((await remove('director-1')).status).toBe(409);
    expect((await remove('viewer-2')).status).toBe(404);
  });

  it('removes a director who created invites, and their open invites stay open', async () => {
    await db.insert(schema.user).values({ id: 'director-2', name: 'Second Director', email: 'second@example.test', role: 'director', emailVerified: false, createdAt: at(3), updatedAt: at(3) });
    const invite = await createInvite(db, 'evaluator', 'director-2');

    expect((await remove('director-2')).status).toBe(200);
    expect(await findOpenInvite(db, invite.token)).not.toBeNull();
  });
});
