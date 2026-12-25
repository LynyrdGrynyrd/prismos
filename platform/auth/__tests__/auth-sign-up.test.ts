// @vitest-environment node
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { auth as Auth } from '../auth';

// A test sets failRecord to make the next recordInviteUser call fail, as a database error would.
const failRecord = vi.hoisted(() => ({ next: false }));
vi.mock('../invites', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../invites')>();
  return {
    ...actual,
    recordInviteUser: async (...args: Parameters<typeof actual.recordInviteUser>) => {
      if (failRecord.next) {
        failRecord.next = false;
        throw new Error('database is locked');
      }
      return actual.recordInviteUser(...args);
    },
  };
});

// DB mode against a throwaway SQLite file, migrated the way register() (instrumentation.ts) migrates a deployment.
const dir = mkdtempSync(path.join(tmpdir(), 'prismos-auth-'));
let auth: NonNullable<typeof Auth>;

beforeAll(async () => {
  vi.stubEnv('PRISMOS_DB', `file:${path.join(dir, 'auth.db')}`);
  vi.stubEnv('BETTER_AUTH_SECRET', randomBytes(32).toString('base64'));
  vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
  vi.stubEnv('PRISMOS_OWNER_EMAIL', 'First@Example.test');
  const { runMigrations } = await import('@/db/migrate');
  await runMigrations();
  const mod = await import('../auth');
  if (!mod.auth) throw new Error('platform/auth/auth did not start in DB mode');
  auth = mod.auth;
});

afterAll(async () => {
  const { getDbClient } = await import('@/db/client');
  getDbClient()?.close();
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

const body = (email: string) => ({ name: email, email, password: 'correct-horse-battery-9' });

describe('sign-up in DB mode', () => {
  // While no account exists, only the owner's email can create the first one.
  it("refuses a first account that is not the owner's", async () => {
    await expect(auth.api.signUpEmail({ body: body('intruder@example.test') })).rejects.toMatchObject({ statusCode: 403 });
  });

  it('makes the first account a director', async () => {
    const result = await auth.api.signUpEmail({ body: body('first@example.test') });
    expect(result.user).toMatchObject({ email: 'first@example.test', role: 'director' });
  });

  it('refuses every account after the first', async () => {
    await expect(auth.api.signUpEmail({ body: body('second@example.test') })).rejects.toMatchObject({
      statusCode: 403,
    });
  });

  it('gives an email that has an account the same answer as one that has none', async () => {
    const refusal = (email: string, headers?: Headers) =>
      auth.api.signUpEmail({ body: body(email), ...(headers ? { headers } : {}) }).then(
        () => null,
        (error: { statusCode: number; body: unknown }) => [error.statusCode, error.body],
      );
    expect(await refusal('first@example.test')).toEqual(await refusal('nobody@example.test'));
    const forged = new Headers({ 'x-prismos-invite': 'made-up' });
    expect(await refusal('first@example.test', forged)).toEqual(await refusal('nobody@example.test', forged));
  });

  it('refuses a password under 12 characters', async () => {
    const { getDb } = await import('@/db/client');
    const { createInvite } = await import('../invites');
    const invite = await createInvite(getDb()!, 'viewer', null);
    await expect(
      auth.api.signUpEmail({ body: { ...body('short@example.test'), password: 'elevenchars' }, headers: new Headers({ 'x-prismos-invite': invite.token }) }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  // After the owner, an account comes only through a director's invite link.
  describe('through an invite', () => {
    const withInvite = (token: string) => new Headers({ 'x-prismos-invite': token });

    it('takes the role the invite names, and the invite records who used it', async () => {
      const { getDb } = await import('@/db/client');
      const { createInvite } = await import('../invites');
      const invite = await createInvite(getDb()!, 'evaluator', null);
      const result = await auth.api.signUpEmail({ body: body('invited@example.test'), headers: withInvite(invite.token) });
      expect(result.user).toMatchObject({ email: 'invited@example.test', role: 'evaluator' });
      const rows = await getDb()!.select().from((await import('@/db/schema')).inviteTokens);
      expect(rows.find((row) => row.id === invite.id)).toMatchObject({ usedBy: result.user.id });
    });

    it('refuses a link that was used already', async () => {
      const { getDb } = await import('@/db/client');
      const { createInvite } = await import('../invites');
      const invite = await createInvite(getDb()!, 'viewer', null);
      await auth.api.signUpEmail({ body: body('once@example.test'), headers: withInvite(invite.token) });
      await expect(auth.api.signUpEmail({ body: body('twice@example.test'), headers: withInvite(invite.token) })).rejects.toMatchObject({ statusCode: 403 });
    });

    it('keeps the account when recording its invite fails: it signs in, and the invite opens again', async () => {
      const { getDb } = await import('@/db/client');
      const { createInvite, findOpenInvite } = await import('../invites');
      const invite = await createInvite(getDb()!, 'viewer', null);
      failRecord.next = true;
      const reported = vi.spyOn(console, 'error').mockImplementation(() => {});

      const result = await auth.api.signUpEmail({ body: body('unrecorded@example.test'), headers: withInvite(invite.token) });

      expect(result.user).toMatchObject({ role: 'viewer' });
      expect(reported).toHaveBeenCalledOnce();
      reported.mockRestore();
      const signedIn = await auth.api.signInEmail({ body: { email: 'unrecorded@example.test', password: 'correct-horse-battery-9' } });
      expect(signedIn.user.email).toBe('unrecorded@example.test');
      expect(await findOpenInvite(getDb()!, invite.token, Date.now() + 61_000)).not.toBeNull();
    });

    it('refuses an expired link', async () => {
      const { getDb } = await import('@/db/client');
      const { createInvite } = await import('../invites');
      const invite = await createInvite(getDb()!, 'viewer', null, Date.now() - 8 * 24 * 60 * 60 * 1000);
      await expect(auth.api.signUpEmail({ body: body('late@example.test'), headers: withInvite(invite.token) })).rejects.toMatchObject({ statusCode: 403 });
    });
  });
});
