// @vitest-environment node
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { inspect } from 'node:util';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { auth as Auth } from '../auth';

const dir = mkdtempSync(path.join(tmpdir(), 'prismos-auth-log-'));
let auth: NonNullable<typeof Auth>;
const written = () => inspect(output.flatMap((spy) => spy.mock.calls), { depth: 10 });
const output = (['error', 'warn', 'log'] as const).map((level) => vi.spyOn(console, level));

beforeAll(async () => {
  for (const spy of output) spy.mockImplementation(() => {});
  vi.stubEnv('PRISMOS_DB', `file:${path.join(dir, 'auth.db')}`);
  vi.stubEnv('BETTER_AUTH_SECRET', randomBytes(32).toString('base64'));
  vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
  vi.stubEnv('PRISMOS_OWNER_EMAIL', 'owner@example.test');
  const { runMigrations } = await import('@/db/migrate');
  await runMigrations();
  auth = (await import('../auth')).auth!;
});

afterEach(() => {
  for (const spy of output) spy.mockClear();
});

afterAll(async () => {
  (await import('@/db/client')).getDbClient()?.close();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

const signUp = () =>
  auth.handler(
    new Request('http://localhost:3000/api/auth/sign-up/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
      body: JSON.stringify({ name: 'LOGSECRET Owner', email: 'owner@example.test', password: 'LOGSECRET-password-9' }),
    }),
  );

describe('a failed database write in sign-in or sign-up', () => {
  it.each(['account', 'user'])('logs its code and table, never the values: %s', async (table) => {
    const { getDbClient } = await import('@/db/client');
    await getDbClient()!.execute(`CREATE TRIGGER refuse BEFORE INSERT ON "${table}" BEGIN SELECT RAISE(ABORT, 'refused'); END`);
    const response = await signUp();
    await getDbClient()!.execute('DROP TRIGGER refuse');
    await getDbClient()!.execute('DELETE FROM user');

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(await response.text()).not.toMatch(/insert into|LOGSECRET/);
    expect(written()).toContain('SQLITE_CONSTRAINT');
    expect(written()).toContain(table);
    // The last is a password hash: salt, colon, key.
    expect(written()).not.toMatch(/LOGSECRET|owner@example\.test|[0-9a-f]{32}:[0-9a-f]{64}/);
  });
});
