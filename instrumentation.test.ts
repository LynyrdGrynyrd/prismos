// @vitest-environment node
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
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

describe('onRequestError on a failed query', () => {
  it('logs its code and table, never its values', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const cause = Object.assign(new Error('SQLITE_BUSY: database is locked'), { name: 'LibsqlError', code: 'SQLITE_BUSY' });
    const { DrizzleQueryError } = await import('drizzle-orm/errors');

    await onRequestError(new DrizzleQueryError('select * from "inviteTokens" where "token" = ?', ['LOGSECRET'], cause), request, context);

    expect(JSON.parse(String(consoleError.mock.calls[0]?.[0]))).toEqual({ route: '/dashboard', routeType: 'render', message: 'Failed query: SQLITE_BUSY, table inviteTokens' });
    consoleError.mockRestore();
  });
});

describe('register', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pippin-register-'));

  beforeEach(() => {
    vi.stubEnv('NEXT_RUNTIME', 'nodejs');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.doUnmock('@/db/client');
    vi.doUnmock('@/db/migrate');
  });

  afterAll(async () => {
    const { getDbClient } = await import('@/db/client');
    getDbClient()?.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('stops when only the first name of the database setting is given, and warns about any other', async () => {
    vi.stubEnv('PIPPIN_DB', '');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubEnv('PRISMOS_HSTS', 'off');
    await register();
    expect(warn).toHaveBeenCalledWith('PRISMOS_HSTS: these settings start with PIPPIN_ now.');

    vi.stubEnv('PRISMOS_DB', 'file:/data/team.db');
    await expectExit('PRISMOS_HSTS, PRISMOS_DB: these settings start with PIPPIN_ now.');
  });

  // A localStorage deployment must start even where libsql's native binary cannot load.
  it('does nothing in localStorage mode, without loading libsql', async () => {
    vi.doMock('@/db/client', () => {
      throw new Error('libsql loaded in localStorage mode');
    });
    vi.doMock('@/db/migrate', () => {
      throw new Error('libsql loaded in localStorage mode');
    });
    vi.stubEnv('PIPPIN_DB', '');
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
    vi.stubEnv('PIPPIN_DB', `file:${path.join(dir, 'unused.db')}`);
    vi.stubEnv('BETTER_AUTH_SECRET', '');
    vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
    await expectExit('BETTER_AUTH_SECRET is required when PIPPIN_DB is set');
  });

  // Compose reads what follows the equals sign as the value, a comment included.
  it.each([
    ['the comment .env.example once had in its place', '# Generate: openssl rand -base64 32'],
    ['one short enough to guess', 'pippin-secret'],
  ])('exits in DB mode with a secret that is %s', async (_what, secret) => {
    vi.stubEnv('PIPPIN_DB', `file:${path.join(dir, 'unused.db')}`);
    vi.stubEnv('BETTER_AUTH_SECRET', secret);
    vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
    await expectExit('Generate one: openssl rand -base64 32');
  });

  it('exits in DB mode without an auth URL', async () => {
    vi.stubEnv('PIPPIN_DB', `file:${path.join(dir, 'unused.db')}`);
    vi.stubEnv('BETTER_AUTH_SECRET', randomBytes(32).toString('base64'));
    vi.stubEnv('BETTER_AUTH_URL', '');
    await expectExit('BETTER_AUTH_URL is required when PIPPIN_DB is set');
  });

  it('exits in DB mode with an auth URL that is not https outside localhost', async () => {
    vi.stubEnv('PIPPIN_DB', `file:${path.join(dir, 'unused.db')}`);
    vi.stubEnv('BETTER_AUTH_SECRET', randomBytes(32).toString('base64'));
    vi.stubEnv('BETTER_AUTH_URL', 'http://pippin.example.com');
    await expectExit('BETTER_AUTH_URL must be an https URL');
  });

  it('warns when a public server does not say which header holds the client address', async () => {
    vi.stubEnv('PIPPIN_DB', `file:${path.join(dir, 'portfolio.db')}`);
    vi.stubEnv('BETTER_AUTH_SECRET', randomBytes(32).toString('base64'));
    vi.stubEnv('BETTER_AUTH_URL', 'https://pippin.example.com');
    vi.stubEnv('PIPPIN_OWNER_EMAIL', 'owner@example.test');
    vi.stubEnv('PIPPIN_TRUSTED_IP_HEADER', '');
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await register();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('PIPPIN_TRUSTED_IP_HEADER is not set'));

    warn.mockClear();
    vi.stubEnv('PIPPIN_TRUSTED_IP_HEADER', 'x-real-ip');
    await register();
    expect(warn).not.toHaveBeenCalled();
  });

  it('migrates the database before the server answers', async () => {
    vi.stubEnv('PIPPIN_DB', `file:${path.join(dir, 'portfolio.db')}`);
    vi.stubEnv('BETTER_AUTH_SECRET', randomBytes(32).toString('base64'));
    vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
    vi.stubEnv('PIPPIN_OWNER_EMAIL', 'owner@example.test');
    vi.spyOn(console, 'log').mockImplementation(() => {});

    await register();

    const { getDbClient } = await import('@/db/client');
    const tables = await getDbClient()?.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'projects'");
    expect(tables?.rows).toHaveLength(1);
  });

  // Two instances starting on one database both find the same migrations pending.
  it('starts when another instance applies the same migrations first', async () => {
    // db/client keeps one client per process: close the last test's and load a fresh one.
    (await import('@/db/client')).getDbClient()?.close();
    vi.resetModules();
    vi.stubEnv('PIPPIN_DB', `file:${path.join(dir, 'race.db')}`);
    vi.stubEnv('BETTER_AUTH_SECRET', randomBytes(32).toString('base64'));
    vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
    vi.stubEnv('PIPPIN_OWNER_EMAIL', 'owner@example.test');
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const exit = vi.spyOn(process, 'exit').mockImplementation((code) => {
      throw new Error(`exit ${String(code)}`);
    });

    await Promise.all([register(), register()]);

    expect(exit).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
    const { getDbClient } = await import('@/db/client');
    const tables = await getDbClient()?.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'projects'");
    expect(tables?.rows).toHaveLength(1);
  });

  it('keeps a daily copy of a database that has accounts', async () => {
    (await import('@/db/client')).getDbClient()?.close();
    vi.resetModules();
    const folder = path.join(dir, 'daily');
    mkdirSync(folder);
    vi.stubEnv('PIPPIN_DB', `file:${path.join(folder, 'team.db')}`);
    vi.stubEnv('BETTER_AUTH_SECRET', randomBytes(32).toString('base64'));
    vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
    vi.stubEnv('PIPPIN_OWNER_EMAIL', 'owner@example.test');
    vi.spyOn(console, 'log').mockImplementation(() => {});
    await register();
    const { getDbClient } = await import('@/db/client');
    await getDbClient()?.execute("INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('o', 'Owner', 'owner@example.test', 0, 0, 0)");

    // The owner has signed up, so the variable may go.
    vi.stubEnv('PIPPIN_OWNER_EMAIL', '');
    await register();

    expect(readdirSync(path.join(folder, 'backups'))).toEqual([expect.stringMatching(/^daily-.*\.db$/)]);
  });

  it('exits on a database that a newer version has migrated', async () => {
    (await import('@/db/client')).getDbClient()?.close();
    vi.resetModules();
    vi.stubEnv('PIPPIN_DB', `file:${path.join(dir, 'newer.db')}`);
    vi.stubEnv('BETTER_AUTH_SECRET', randomBytes(32).toString('base64'));
    vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
    vi.stubEnv('PIPPIN_OWNER_EMAIL', 'owner@example.test');
    vi.spyOn(console, 'log').mockImplementation(() => {});
    await register();
    const { getDbClient } = await import('@/db/client');
    await getDbClient()?.execute("INSERT INTO __drizzle_migrations (hash, created_at) VALUES ('later', 9999999999999)");
    await expectExit('This database was last used by a newer Pippin.');
  });

  it('exits on a database with no account and no owner email, after migrating it', async () => {
    (await import('@/db/client')).getDbClient()?.close();
    vi.resetModules();
    vi.stubEnv('PIPPIN_DB', `file:${path.join(dir, 'ownerless.db')}`);
    vi.stubEnv('BETTER_AUTH_SECRET', randomBytes(32).toString('base64'));
    vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
    vi.stubEnv('PIPPIN_OWNER_EMAIL', '');
    vi.spyOn(console, 'log').mockImplementation(() => {});
    await expectExit('PIPPIN_OWNER_EMAIL is required until the first account exists');
  });
});
