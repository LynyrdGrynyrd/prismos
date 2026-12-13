// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// X-06 (D6): DB mode needs the public auth URL, over https outside localhost; passkeys are bound to its host.
const dir = mkdtempSync(path.join(tmpdir(), 'prismos-auth-url-'));

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('PRISMOS_DB', `file:${path.join(dir, 'auth.db')}`);
  vi.stubEnv('BETTER_AUTH_SECRET', 'test-secret-test-secret-test-secret');
});

afterEach(async () => {
  (await import('@/db/client')).getDbClient()?.close();
  vi.unstubAllEnvs();
});

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('the auth URL in DB mode', () => {
  it('is required', async () => {
    vi.stubEnv('BETTER_AUTH_URL', '');
    await expect(import('../auth')).rejects.toThrow('BETTER_AUTH_URL is required when PRISMOS_DB is set');
  });

  it.each([['http://prismos.example.com'], ['prismos.example.com']])('refuses %s: it must be https outside localhost', async (url) => {
    vi.stubEnv('BETTER_AUTH_URL', url);
    await expect(import('../auth')).rejects.toThrow('BETTER_AUTH_URL must be an https URL');
  });

  it.each([['https://prismos.example.com'], ['http://localhost:3000'], ['http://127.0.0.1:3015'], ['http://[::1]:3000']])('accepts %s', async (url) => {
    vi.stubEnv('BETTER_AUTH_URL', url);
    const { auth } = await import('../auth');
    expect(auth).not.toBeNull();
  });
});
