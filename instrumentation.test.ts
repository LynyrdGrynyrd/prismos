// @vitest-environment node
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { onRequestError, register } from './instrumentation';

const request = { path: '/dashboard?id=1', method: 'GET', headers: { cookie: 'session=secret', authorization: 'Bearer secret' } };
const context = {
  routerKind: 'App Router',
  routePath: '/dashboard',
  routeType: 'render',
  renderSource: 'server-rendering',
  revalidateReason: undefined,
} as const;

describe('onRequestError', () => {
  it('logs one JSON line with route, type, digest and message, never headers', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = Object.assign(new Error('boom'), { digest: '123' });

    await onRequestError(error, request, context);

    expect(consoleError).toHaveBeenCalledTimes(1);
    const line = String(consoleError.mock.calls[0]?.[0]);
    expect(JSON.parse(line)).toEqual({ route: '/dashboard', routeType: 'render', digest: '123', message: 'boom' });
    expect(line).not.toContain('secret');
    consoleError.mockRestore();
  });

  it('logs a thrown non-Error as its string', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    await onRequestError('plain', request, context);

    expect(JSON.parse(String(consoleError.mock.calls[0]?.[0]))).toEqual({ route: '/dashboard', routeType: 'render', message: 'plain' });
    consoleError.mockRestore();
  });
});

describe('register', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'prismos-register-'));

  beforeEach(() => {
    vi.stubEnv('NEXT_RUNTIME', 'nodejs');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    const { getDbClient } = await import('@/db/client');
    getDbClient()?.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('does nothing in localStorage mode', async () => {
    vi.stubEnv('PRISMOS_DB', '');
    vi.stubEnv('BETTER_AUTH_SECRET', '');
    await expect(register()).resolves.toBeUndefined();
  });

  // Next keeps serving 500s after a register() throw, so the process has to exit.
  async function expectExit(message: string) {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const exit = vi.spyOn(process, 'exit').mockImplementation((code) => {
      throw new Error(`exit ${String(code)}`);
    });
    await expect(register()).rejects.toThrow('exit 1');
    expect(exit).toHaveBeenCalledTimes(1);
    expect(String(consoleError.mock.calls[0]?.[1])).toContain(message);
  }

  it('exits in DB mode without an auth secret', async () => {
    vi.stubEnv('PRISMOS_DB', `file:${path.join(dir, 'unused.db')}`);
    vi.stubEnv('BETTER_AUTH_SECRET', '');
    vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
    await expectExit('BETTER_AUTH_SECRET is required when PRISMOS_DB is set');
  });

  it('exits in DB mode without an auth URL', async () => {
    vi.stubEnv('PRISMOS_DB', `file:${path.join(dir, 'unused.db')}`);
    vi.stubEnv('BETTER_AUTH_SECRET', randomBytes(32).toString('base64'));
    vi.stubEnv('BETTER_AUTH_URL', '');
    await expectExit('BETTER_AUTH_URL is required when PRISMOS_DB is set');
  });

  it('migrates the database before the server answers', async () => {
    vi.stubEnv('PRISMOS_DB', `file:${path.join(dir, 'prismos.db')}`);
    vi.stubEnv('BETTER_AUTH_SECRET', randomBytes(32).toString('base64'));
    vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
    vi.spyOn(console, 'log').mockImplementation(() => {});

    await register();

    const { getDbClient } = await import('@/db/client');
    const tables = await getDbClient()?.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'projects'");
    expect(tables?.rows).toHaveLength(1);
  });
});
