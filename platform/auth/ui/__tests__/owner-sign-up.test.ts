// @vitest-environment node
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// DB mode against a throwaway SQLite file, migrated the way register() (instrumentation.ts) migrates a deployment.
const dir = mkdtempSync(path.join(tmpdir(), 'prismos-owner-sign-up-'));

beforeAll(async () => {
  vi.stubEnv('PRISMOS_DB', `file:${path.join(dir, 'auth.db')}`);
  vi.stubEnv('BETTER_AUTH_SECRET', randomBytes(32).toString('base64'));
  vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
  vi.stubEnv('PRISMOS_OWNER_EMAIL', 'owner@example.test');
  const { runMigrations } = await import('@/db/migrate');
  await runMigrations();
});

afterAll(async () => {
  const { getDbClient } = await import('@/db/client');
  getDbClient()?.close();
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

// D-16: the pages offer sign-up without an invite exactly while the user-create hook would accept it.
describe('isOwnerSignUpOpen', () => {
  it("is open until the owner's account exists, then closed", async () => {
    const { isOwnerSignUpOpen } = await import('../owner-sign-up');
    const { auth } = await import('../../auth');
    if (!auth) throw new Error('platform/auth/auth did not start in DB mode');

    expect(await isOwnerSignUpOpen()).toBe(true);
    await auth.api.signUpEmail({ body: { name: 'Owner', email: 'owner@example.test', password: 'correct-horse-battery-9' } });
    expect(await isOwnerSignUpOpen()).toBe(false);
  });
});
