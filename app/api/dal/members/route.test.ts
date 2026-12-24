// @vitest-environment node
import { eq } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as schema from '@/db/schema';
import type { Db } from '@/db/client';
import { claimInvite, createInvite, findOpenInvite, recordInviteUser } from '@/platform/auth/invites';
import { removeMember, setMemberRole } from '@/platform/auth/members';
import { openRouteDatabase } from '@/app/api/dal/__tests__/route-database';

const session = vi.hoisted(() => ({ userId: 'director-1' }));
let db: Db;

// The role a request came in with, which another request may change before this one writes.
vi.mock('@/platform/auth/auth-session', () => ({
  getAuthenticatedUser: async () => ({ userId: session.userId, name: session.userId, role: 'director' }),
}));

import { DELETE, PATCH } from './[id]/route';
import { GET } from './route';

const list = async () => (await (await GET(new Request('http://localhost/api/dal/members'))).json()) as { id: string; role: string }[];
const patch = (id: string, body: unknown) =>
  PATCH(new Request(`http://localhost/api/dal/members/${id}`, { method: 'PATCH', body: JSON.stringify(body) }), { params: Promise.resolve({ id }) });
const remove = (id: string) => DELETE(new Request(`http://localhost/api/dal/members/${id}`, { method: 'DELETE' }), { params: Promise.resolve({ id }) });

const at = (minute: number) => new Date(Date.UTC(2026, 11, 14, 12, minute));

const directors = async () => (await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.role, 'director'))).map((row) => row.id);
/** An account with the director role, made or given it back. */
const addDirector = (id: string) =>
  db
    .insert(schema.user)
    .values({ id, name: id, email: `${id}@example.test`, role: 'director', emailVerified: false, createdAt: at(5), updatedAt: at(5) })
    .onConflictDoUpdate({ target: schema.user.id, set: { role: 'director' } });

beforeAll(async () => {
  ({ db } = await openRouteDatabase());
  await db.insert(schema.user).values([
    { id: 'director-1', name: 'Dana Director', email: 'director@example.test', role: 'director', twoFactorEnabled: true, emailVerified: false, createdAt: at(0), updatedAt: at(0) },
    { id: 'evaluator-1', name: 'Eve Evaluator', email: 'evaluator@example.test', role: 'evaluator', emailVerified: false, createdAt: at(1), updatedAt: at(1) },
  ]);
});

beforeEach(() => {
  session.userId = 'director-1';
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

  it('removes a director, and the open invites they made stop working', async () => {
    await addDirector('director-2');
    const theirs = await createInvite(db, 'director', 'director-2');
    const mine = await createInvite(db, 'evaluator', 'director-1');

    expect((await remove('director-2')).status).toBe(200);
    expect(await findOpenInvite(db, theirs.token)).toBeNull();
    expect(await claimInvite(db, theirs.token)).toBeNull();
    expect(await findOpenInvite(db, mine.token)).not.toBeNull();
  });
});

describe('a director who no longer is one', () => {
  it('loses the open invites they made, so a demotion leaves no way back in', async () => {
    await addDirector('director-2');
    const theirs = await createInvite(db, 'director', 'director-2');
    const res = await PATCH(new Request('http://test', { method: 'PATCH', body: JSON.stringify({ role: 'viewer' }) }), { params: Promise.resolve({ id: 'director-2' }) });
    expect(res.status).toBe(200);
    expect(await claimInvite(db, theirs.token)).toBeNull();
  });
});

describe('the team keeps a director', () => {
  /** A request signed in as `userId`, whose body arrives only once `sent` settles. */
  function slowly(userId: string, method: 'PATCH' | 'DELETE', id: string, sent: Promise<void>) {
    session.userId = userId;
    const body = new ReadableStream<Uint8Array>({
      async pull(controller) {
        await sent;
        controller.enqueue(new TextEncoder().encode(JSON.stringify({ role: 'viewer' })));
        controller.close();
      },
    });
    const request = new Request(`http://localhost/api/dal/members/${id}`, { method, ...(method === 'PATCH' ? { body, duplex: 'half' } : {}) } as RequestInit);
    return (method === 'PATCH' ? PATCH : DELETE)(request, { params: Promise.resolve({ id }) });
  }

  it.each([
    ['change', 'PATCH', 'PATCH'],
    ['remove', 'DELETE', 'DELETE'],
    ['change and remove', 'PATCH', 'DELETE'],
  ] as const)('when two of them %s each other at once', async (_what, first, second) => {
    await addDirector('director-1');
    await addDirector('director-2');
    let send: () => void = () => undefined;
    const sent = new Promise<void>((resolve) => {
      send = resolve;
    });
    const both = [slowly('director-1', first, 'director-2', sent), slowly('director-2', second, 'director-1', sent)];
    send();
    const statuses = (await Promise.all(both)).map((response) => response.status).sort();

    expect(statuses).toEqual([200, 403]);
    expect(await directors()).toHaveLength(1);
  });

  it('refuses to take the role from the last one, or remove them, whoever asks', async () => {
    await addDirector('director-1');
    await db.delete(schema.user).where(eq(schema.user.id, 'director-2'));
    expect(await setMemberRole(db, 'director-1', 'director-1', 'viewer')).toBe('last-director');
    expect(await setMemberRole(db, 'director-1', 'director-1', 'director')).toBe('done');
    expect(await removeMember(db, 'director-1', 'director-1')).toBe('last-director');
    expect(await directors()).toEqual(['director-1']);
  });
});
