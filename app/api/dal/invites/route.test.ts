// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as schema from '@/db/schema';

const dir = mkdtempSync(path.join(tmpdir(), 'pippin-invite-routes-'));
const client = createClient({ url: `file:${path.join(dir, 'routes.db')}` });
const db = drizzle(client, { schema });

vi.mock('@/db/client', () => ({ getDb: () => db }));
vi.mock('@/app/api/dal/_helpers', () => ({
  requirePermission: async () => ({ user: { userId: 'director-1', role: 'director' }, error: null }),
}));

import { DELETE } from './[id]/route';
import { GET, POST } from './route';

const post = (body: unknown) =>
  POST(new Request('http://localhost/api/dal/invites', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }));
const remove = (id: string) => DELETE(new Request(`http://localhost/api/dal/invites/${id}`, { method: 'DELETE' }), { params: Promise.resolve({ id }) });

beforeAll(async () => {
  await migrate(db, { migrationsFolder: path.resolve(process.cwd(), 'drizzle') });
  // createdBy references the director's account.
  await db.insert(schema.user).values({ id: 'director-1', name: 'Director', email: 'director@example.test', emailVerified: false, createdAt: new Date(), updatedAt: new Date() });
});

afterAll(() => {
  client.close();
  rmSync(dir, { recursive: true, force: true });
});

// A director creates, lists and revokes invites; the token is shown once.
describe('/api/dal/invites', () => {
  it('creates an invite whose token only the response carries, lists it and revokes it', async () => {
    const created = await post({ role: 'viewer' });
    expect(created.status).toBe(201);
    const invite = (await created.json()) as { id: string; token: string; role: string; expiresAt: number };
    expect(invite).toMatchObject({ role: 'viewer', token: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/) });

    const listed = (await (await GET(new Request('http://localhost/api/dal/invites'))).json()) as Record<string, unknown>[];
    expect(listed).toEqual([{ id: invite.id, role: 'viewer', expiresAt: invite.expiresAt, createdAt: expect.any(Number) }]);

    expect((await remove(invite.id)).status).toBe(200);
    expect(await (await GET(new Request('http://localhost/api/dal/invites'))).json()).toEqual([]);
    expect((await remove(invite.id)).status).toBe(404);
  });

  it('refuses a role that does not exist', async () => {
    expect((await post({ role: 'admin' })).status).toBe(400);
  });
});
