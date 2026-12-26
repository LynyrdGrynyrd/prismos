// @vitest-environment node
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Db } from '@/db/client';
import * as schema from '@/db/schema';
import type { auth as Auth } from '../auth';
import { createPasswordLink, findPasswordLink, listMembers, removeMember, setMemberRole, turnOffTwoFactor } from '../members';

// The real Better Auth on a throwaway database: a link is only good if its own /reset-password takes it.
const dir = mkdtempSync(path.join(tmpdir(), 'password-links-'));
const HOUR = 60 * 60 * 1000;
const OLD = 'correct-horse-battery-9';
const NEW = 'a-new-horse-battery-10';
let auth: NonNullable<typeof Auth>;
let db: Db;
let n = 0;

const post = (endpoint: string, body: object) =>
  auth.handler(
    new Request(`http://localhost:3000/api/auth${endpoint}`, {
      method: 'POST',
      // An address of its own for each call, so no test meets the rate limit.
      headers: { 'content-type': 'application/json', origin: 'http://localhost:3000', 'x-forwarded-for': `203.0.113.${(n = (n % 250) + 1)}` },
      body: JSON.stringify(body),
    }),
  );
const signIn = (email: string, password: string) => post('/sign-in/email', { email, password });
const reset = (token: string, newPassword = NEW) => post('/reset-password', { token, newPassword });

/** A member with a password, made as a sign-up by invite makes one. */
async function addMember(role: 'director' | 'evaluator' | 'viewer' = 'evaluator') {
  const { createInvite } = await import('../invites');
  const email = `member-${(n += 1)}@example.test`;
  const { token } = await createInvite(db, role, null);
  const { user } = await auth.api.signUpEmail({ body: { name: email, email, password: OLD }, headers: new Headers({ 'x-prismos-invite': token }) });
  return { id: user.id, email };
}
async function link(actorId: string | null, id: string, now?: number) {
  const made = await createPasswordLink(db, actorId, id, now);
  if (typeof made === 'string') throw new Error(made);
  return made;
}

let director: { id: string; email: string };
let member: { id: string; email: string };

beforeAll(async () => {
  vi.stubEnv('PRISMOS_DB', `file:${path.join(dir, 'auth.db')}`);
  vi.stubEnv('BETTER_AUTH_SECRET', randomBytes(32).toString('base64'));
  vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
  vi.stubEnv('PRISMOS_OWNER_EMAIL', 'owner@example.test');
  vi.stubEnv('PRISMOS_TRUSTED_IP_HEADER', 'x-forwarded-for');
  const { runMigrations } = await import('@/db/migrate');
  await runMigrations();
  auth = (await import('../auth')).auth!;
  db = (await import('@/db/client')).getDb()!;
  const { user } = await auth.api.signUpEmail({ body: { name: 'Owner', email: 'owner@example.test', password: OLD } });
  director = { id: user.id, email: user.email };
});

beforeEach(async () => {
  member = await addMember();
});

afterAll(async () => {
  (await import('@/db/client')).getDbClient()?.close();
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

describe('a password link', () => {
  it('sets a new password once, ends the sessions there were, and the old password stops working', async () => {
    const { token } = await link(director.id, member.id);
    const sessions = () => db.select().from(schema.session).where(eq(schema.session.userId, member.id));
    expect((await signIn(member.email, OLD)).status).toBe(200);
    expect((await sessions()).length).toBeGreaterThan(0);

    expect((await reset(token)).status).toBe(200);
    expect(await sessions()).toEqual([]);
    expect((await signIn(member.email, OLD)).status).toBe(401);
    expect((await signIn(member.email, NEW)).status).toBe(200);

    expect(await findPasswordLink(db, token)).toBe(false);
    expect((await reset(token, 'a-third-horse-battery-11')).status).toBe(400);
    expect((await signIn(member.email, NEW)).status).toBe(200);
  });

  it('gives a used, an expired, a replaced and a made-up link one answer, which names no account', async () => {
    const answer = async (token: string) => {
      const response = await reset(token);
      return [response.status, await response.text()];
    };
    const used = await link(director.id, member.id);
    await reset(used.token);
    const expired = await link(director.id, member.id, Date.now() - 24 * HOUR - 1);
    const madeUp = await answer('made-up');
    expect(madeUp[0]).toBe(400);
    expect(await answer(used.token)).toEqual(madeUp);
    expect(await findPasswordLink(db, expired.token)).toBe(false);
    expect(await answer(expired.token)).toEqual(madeUp);

    const first = await link(director.id, member.id);
    const second = await link(director.id, member.id);
    expect(await answer(first.token)).toEqual(madeUp);
    expect(await findPasswordLink(db, second.token)).toBe(true);
    expect((await reset(second.token)).status).toBe(200);
  });

  it('works for 24 hours', async () => {
    const now = Date.now();
    const { token, expiresAt } = await link(director.id, member.id, now);
    expect(expiresAt).toBe(now + 24 * HOUR);
    expect(await findPasswordLink(db, token, now + 24 * HOUR - 1)).toBe(true);
    expect(await findPasswordLink(db, token, now + 24 * HOUR)).toBe(false);
  });

  it('is stored as a hash, so the database cannot give a working link away', async () => {
    const { token } = await link(director.id, member.id);
    const rows = await db.select().from(schema.verification).where(eq(schema.verification.value, member.id));
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toContain(token);
    // What a copy of the database does give away is no token.
    expect((await reset(rows[0]!.identifier)).status).toBe(400);
    expect((await reset(rows[0]!.id)).status).toBe(400);
  });

  it('refuses a short password and keeps the link for the next try', async () => {
    const { token } = await link(director.id, member.id);
    expect((await reset(token, 'elevenchars')).status).toBe(400);
    expect((await reset(token)).status).toBe(200);
  });

  it('is only for a director to make, or for whoever runs the server, and only for an account there is', async () => {
    const evaluator = await addMember();
    expect(await createPasswordLink(db, evaluator.id, member.id)).toBe('not-director');
    expect(await createPasswordLink(db, 'nobody', member.id)).toBe('not-director');
    expect(await createPasswordLink(db, director.id, 'nobody')).toBe('not-found');
    expect((await reset((await link(null, director.id)).token, OLD)).status).toBe(200);
  });

  it('ends with the role of the director who made it, so a demotion or a removal leaves no way back in', async () => {
    const leaving = await addMember('director');
    const theirs = await link(leaving.id, member.id);
    const other = await addMember();
    const mine = await link(director.id, other.id);
    expect(await setMemberRole(db, director.id, leaving.id, 'viewer')).toBe('done');
    expect((await reset(theirs.token)).status).toBe(400);
    expect(await findPasswordLink(db, mine.token)).toBe(true);

    expect(await setMemberRole(db, director.id, leaving.id, 'director')).toBe('done');
    const again = await link(leaving.id, member.id);
    expect(await removeMember(db, director.id, leaving.id)).toBe('done');
    expect((await reset(again.token)).status).toBe(400);
  });

  it('ends with the account it is for', async () => {
    const { token } = await link(director.id, member.id);
    await removeMember(db, director.id, member.id);
    expect(await findPasswordLink(db, token)).toBe(false);
  });
});

describe('two-factor', () => {
  const setUp = async (id: string) => {
    await db.insert(schema.twoFactor).values({ id: `tf-${id}`, userId: id, secret: 's', backupCodes: 'b' });
    await db.update(schema.user).set({ twoFactorEnabled: true }).where(eq(schema.user.id, id));
  };
  const asksForCode = async (password: string) => 'twoFactorRedirect' in ((await (await signIn(member.email, password)).json()) as object);

  it('still asks after a password link, and no longer once a director turned it off', async () => {
    await setUp(member.id);
    expect((await reset((await link(director.id, member.id)).token)).status).toBe(200);
    expect(await asksForCode(NEW)).toBe(true);

    expect(await turnOffTwoFactor(db, director.id, member.id)).toBe('done');
    expect(await asksForCode(NEW)).toBe(false);
    expect(await db.select().from(schema.twoFactor).where(eq(schema.twoFactor.userId, member.id))).toEqual([]);
    expect((await listMembers(db)).find(({ id }) => id === member.id)).toMatchObject({ twoFactorEnabled: false });
  });

  it('is only for a director to turn off, or for whoever runs the server, and only for an account there is', async () => {
    await setUp(member.id);
    const evaluator = await addMember();
    expect(await turnOffTwoFactor(db, evaluator.id, member.id)).toBe('not-director');
    expect(await asksForCode(OLD)).toBe(true);
    expect(await turnOffTwoFactor(db, director.id, 'nobody')).toBe('not-found');
    expect(await turnOffTwoFactor(db, null, member.id)).toBe('done');
    expect(await asksForCode(OLD)).toBe(false);
  });
});

it('whoever runs the server can make someone a director, also when none is left', async () => {
  await db.update(schema.user).set({ role: 'viewer' });
  expect(await setMemberRole(db, null, member.id, 'director')).toBe('done');
  expect((await listMembers(db)).filter(({ role }) => role === 'director').map(({ id }) => id)).toEqual([member.id]);
});
