// @vitest-environment node
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { auth as Auth } from '../auth';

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
  // X-06 (D1): while no account exists, only the owner's email can create the first one.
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

  // X-05: after the owner, an account comes only through a director's invite link.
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

    it('refuses an expired link', async () => {
      const { getDb } = await import('@/db/client');
      const { createInvite } = await import('../invites');
      const invite = await createInvite(getDb()!, 'viewer', null, Date.now() - 8 * 24 * 60 * 60 * 1000);
      await expect(auth.api.signUpEmail({ body: body('late@example.test'), headers: withInvite(invite.token) })).rejects.toMatchObject({ statusCode: 403 });
    });
  });
});
