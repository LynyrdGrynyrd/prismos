// @vitest-environment node
import { eq } from 'drizzle-orm';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as schema from '@/db/schema';
import type { Db } from '@/db/client';
import { claimInvite, createInvite, findOpenInvite, recordInviteUser } from '@/platform/auth/invites';
import { findPasswordLink, removeMember, setMemberRole } from '@/platform/auth/members';
import { openRouteDatabase } from '@/app/api/dal/__tests__/route-database';

const session = vi.hoisted(() => ({ userId: 'director-1' }));
let db: Db;

// The role a request came in with, which another request may change before this one writes.
vi.mock('@/platform/auth/auth-session', () => ({
  getAuthenticatedUser: async () => ({ userId: session.userId, name: session.userId, role: 'director' }),
}));

import { POST as POST_LINK } from './[id]/password-link/route';
import { DELETE, PATCH } from './[id]/route';
import { DELETE as DELETE_TWO_FACTOR } from './[id]/two-factor/route';
import { GET } from './route';

const list = async () => (await (await GET(new Request('http://localhost/api/dal/members'))).json()) as { id: string; role: string }[];
const patch = (id: string, body: unknown) =>
  PATCH(new Request(`http://localhost/api/dal/members/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), { params: Promise.resolve({ id }) });
const remove = (id: string) => DELETE(new Request(`http://localhost/api/dal/members/${id}`, { method: 'DELETE' }), { params: Promise.resolve({ id }) });

const makeLink = (id: string) => POST_LINK(new Request(`http://localhost/api/dal/members/${id}/password-link`, { method: 'POST' }), { params: Promise.resolve({ id }) });
const turnOff = (id: string) => DELETE_TWO_FACTOR(new Request(`http://localhost/api/dal/members/${id}/two-factor`, { method: 'DELETE' }), { params: Promise.resolve({ id }) });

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

// A director sees who has joined, changes a member's role and removes a member.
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

// Each of these can let someone into an account, or shut them out of it.
describe('who can get in', () => {
  const written: string[] = [];
  beforeEach(async () => {
    written.length = 0;
    for (const level of ['log', 'info', 'warn', 'error'] as const) vi.spyOn(console, level).mockImplementation((...line) => void written.push(line.map(String).join(' ')));
    await addDirector('director-1');
    await db
      .insert(schema.user)
      .values({ id: 'member-3', name: 'Mo Member', email: 'mo@example.test', role: 'evaluator', twoFactorEnabled: true, emailVerified: false, createdAt: at(3), updatedAt: at(3) })
      .onConflictDoUpdate({ target: schema.user.id, set: { twoFactorEnabled: true } });
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('a password link is given once, and logged by account id, without the token or an address', async () => {
    const response = await makeLink('member-3');
    expect(response.status).toBe(201);
    const { token, expiresAt } = (await response.json()) as { token: string; expiresAt: number };
    expect(await findPasswordLink(db, token)).toBe(true);
    expect(expiresAt).toBeGreaterThan(Date.now());
    expect(written.map((line) => JSON.parse(line) as unknown)).toEqual([{ event: 'password-link', by: 'director-1', member: 'member-3' }]);
    expect(await (await GET(new Request('http://localhost/api/dal/members'))).text()).not.toContain(token);
  });

  it("a member's two-factor is turned off, and logged", async () => {
    expect((await turnOff('member-3')).status).toBe(200);
    expect((await list()).find(({ id }) => id === 'member-3')).toMatchObject({ twoFactorEnabled: false });
    expect(written.map((line) => JSON.parse(line) as unknown)).toEqual([{ event: 'two-factor-off', by: 'director-1', member: 'member-3' }]);
  });

  it('a removal is logged', async () => {
    expect((await remove('member-3')).status).toBe(200);
    expect(written.map((line) => JSON.parse(line) as unknown)).toEqual([{ event: 'member-removed', by: 'director-1', member: 'member-3' }]);
  });

  // Their own go through the Security page, which asks for the password: a stolen session must not be enough.
  it('neither is for the director themselves, nor for an account there is none of, and nothing is logged', async () => {
    expect((await makeLink('director-1')).status).toBe(409);
    expect((await turnOff('director-1')).status).toBe(409);
    expect((await makeLink('nobody')).status).toBe(404);
    expect((await turnOff('nobody')).status).toBe(404);
    expect((await remove('nobody')).status).toBe(404);
    expect(written).toEqual([]);
  });

  it('is refused to one whose role was taken while the request was on its way', async () => {
    await addDirector('director-2');
    await db.update(schema.user).set({ role: 'viewer' }).where(eq(schema.user.id, 'director-1'));
    expect((await makeLink('member-3')).status).toBe(403);
    expect((await turnOff('member-3')).status).toBe(403);
    expect(written).toEqual([]);
    await addDirector('director-1');
    await db.delete(schema.user).where(eq(schema.user.id, 'director-2'));
  });
});

describe('a director who no longer is one', () => {
  it('loses the open invites they made, so a demotion leaves no way back in', async () => {
    await addDirector('director-2');
    const theirs = await createInvite(db, 'director', 'director-2');
    expect((await patch('director-2', { role: 'viewer' })).status).toBe(200);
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
    const request = new Request(`http://localhost/api/dal/members/${id}`, {
      method,
      ...(method === 'PATCH' ? { headers: { 'content-type': 'application/json' }, body, duplex: 'half' } : {}),
    } as RequestInit);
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
