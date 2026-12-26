// @vitest-environment node
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { auth as Auth } from '../auth';

// Sign-in limits live in the database, so every instance on it counts the same attempts.
const dir = mkdtempSync(path.join(tmpdir(), 'prismos-rate-'));
const owner = { name: 'Owner', email: 'owner@example.test', password: 'correct-horse-battery-9' };
const instances: NonNullable<typeof Auth>[] = [];

async function startInstance() {
  vi.resetModules();
  const { auth } = await import('../auth');
  if (!auth) throw new Error('platform/auth/auth did not start in DB mode');
  return auth;
}

beforeAll(async () => {
  vi.stubEnv('PRISMOS_DB', `file:${path.join(dir, 'auth.db')}`);
  vi.stubEnv('BETTER_AUTH_SECRET', randomBytes(32).toString('base64'));
  vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
  vi.stubEnv('PRISMOS_OWNER_EMAIL', owner.email);
  vi.stubEnv('PRISMOS_TRUSTED_IP_HEADER', 'x-forwarded-for');
  const { runMigrations } = await import('@/db/migrate');
  await runMigrations();
  instances.push(await startInstance());
  await instances[0]!.api.signUpEmail({ body: owner });
  instances.push(await startInstance());
});

afterAll(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

const signIn = (instance: NonNullable<typeof Auth>, ip: string) =>
  instance.handler(
    new Request('http://localhost:3000/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://localhost:3000', 'x-forwarded-for': ip },
      body: JSON.stringify({ email: owner.email, password: owner.password }),
    }),
  );

it('refuses the 4th sign-in in 10 seconds from one address, across two instances on one database', async () => {
  const [first, second] = instances as [NonNullable<typeof Auth>, NonNullable<typeof Auth>];
  const statuses = [];
  for (const instance of [first, second, first, second]) statuses.push((await signIn(instance, '203.0.113.7')).status);
  expect(statuses).toEqual([200, 200, 200, 429]);
  expect((await signIn(first, '198.51.100.9')).status).toBe(200);
});

it('holds the public password page to the same limit, so nobody can try links or passwords there at speed', async () => {
  const [first] = instances as [NonNullable<typeof Auth>];
  const statuses = [];
  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await first.handler(
      new Request('http://localhost:3000/api/auth/reset-password', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:3000', 'x-forwarded-for': '203.0.113.8' },
        body: JSON.stringify({ token: `made-up-${attempt}`, newPassword: owner.password }),
      }),
    );
    statuses.push(response.status);
  }
  expect(statuses).toEqual([400, 400, 400, 429]);
});

it("keeps a limit per address without PRISMOS_TRUSTED_IP_HEADER: one shared limit would let anyone lock every sign-in out", async () => {
  vi.stubEnv('PRISMOS_TRUSTED_IP_HEADER', '');
  const instance = await startInstance();
  for (let attempt = 0; attempt < 3; attempt++) expect((await signIn(instance, '192.0.2.1')).status).toBe(200);
  expect((await signIn(instance, '192.0.2.2')).status).toBe(200);
});

it('never limits get-session: the proxy reads it for every page and prefetch, and a 429 there signs the user out', async () => {
  const [first] = instances as [NonNullable<typeof Auth>];
  const statuses = new Set<number>();
  for (let read = 0; read < 101; read++) {
    const response = await first.handler(
      new Request('http://localhost:3000/api/auth/get-session', { headers: { 'x-forwarded-for': '203.0.113.50' } }),
    );
    statuses.add(response.status);
  }
  expect([...statuses]).toEqual([200]);
});
