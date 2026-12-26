// @vitest-environment node
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { statfs } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createClient, type Client } from '@libsql/client';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import packageJson from '@/package.json';

vi.mock('node:fs/promises', async (original) => {
  const real = await original<typeof import('node:fs/promises')>();
  return { ...real, statfs: vi.fn(real.statfs) };
});

const root = mkdtempSync(path.join(tmpdir(), 'app-migrate-'));
let dir: string;
let client: Client;
let runMigrations: (folder?: string) => Promise<void>;

/** A drizzle/ folder with these migrations, the newest last. */
function release(name: string, ...migrations: string[]): string {
  const folder = path.join(dir, name);
  mkdirSync(path.join(folder, 'meta'), { recursive: true });
  migrations.forEach((sql, i) => writeFileSync(path.join(folder, `${i}.sql`), sql));
  writeFileSync(path.join(folder, 'meta', '_journal.json'), JSON.stringify({ entries: migrations.map((_, i) => ({ tag: String(i), when: 1000 + i, breakpoints: true })) }));
  return folder;
}

const ACCOUNTS = 'CREATE TABLE user (id text PRIMARY KEY)';
const count = async (table: string, on = client) => Number((await on.execute(`SELECT COUNT(*) AS n FROM ${table}`)).rows[0]?.['n']);
const tables = async (on = client) => (await on.execute("SELECT name FROM sqlite_master WHERE type = 'table'")).rows.map((row) => row['name']);
const copy = () => path.join(dir, 'backups', `before-${packageJson.version}.db`);

beforeEach(async () => {
  dir = mkdtempSync(path.join(root, 'db-'));
  vi.resetModules();
  vi.stubEnv('PRISMOS_DB', `file:${path.join(dir, 'team.db')}`);
  vi.spyOn(console, 'log').mockImplementation(() => {});
  client = (await import('@/db/client')).getDbClient()!;
  ({ runMigrations } = await import('@/db/migrate'));
});

afterEach(() => {
  client.close();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('runMigrations', () => {
  it('refuses a database a newer version has migrated, and names the copy made before', async () => {
    const old = release('old', ACCOUNTS);
    await runMigrations(old);
    await client.execute("INSERT INTO user VALUES ('owner')");
    await expect(runMigrations(old)).resolves.toBeUndefined();
    await runMigrations(release('new', ACCOUNTS, 'CREATE TABLE extra (id text)'));

    // The copies of a server updated several times: only the first update after this version has its data.
    for (const version of ['0.1.0', '99.10.0', '99.9.0']) writeFileSync(path.join(dir, 'backups', `before-${version}.db`), '');
    await expect(runMigrations(old)).rejects.toThrow(
      `This database was last used by a newer PrismOS. Start that version, or restore the copy made before the update: ${path.join(dir, 'backups', 'before-99.9.0.db')}.`,
    );
  });

  // Drizzle reads the last migration before it starts, so both of these find the second one waiting.
  it('applies a migration that only changes data once, when two servers start together', async () => {
    await runMigrations(release('old', 'CREATE TABLE tally (id integer)'));
    const next = release('new', 'CREATE TABLE tally (id integer)', 'INSERT INTO tally VALUES (1)');
    // As prepareDbMode calls it.
    const start = () => runMigrations(next).catch(() => runMigrations(next));

    await Promise.all([start(), start()]);

    expect(await count('tally')).toBe(1);
  });

  it('copies a database that has accounts before migrating it', async () => {
    await runMigrations(release('old', ACCOUNTS));
    await client.execute("INSERT INTO user VALUES ('owner')");
    const next = release('new', ACCOUNTS, 'CREATE TABLE extra (id text)');
    await runMigrations(next);

    const before = createClient({ url: `file:${copy()}` });
    expect(await count('user', before)).toBe(1);
    expect(await tables(before)).not.toContain('extra');
    before.close();
    expect(await tables()).toContain('extra');

    // Nothing waits now, so the next start leaves the copy as it is, or makes none.
    rmSync(copy());
    await runMigrations(next);
    expect(existsSync(copy())).toBe(false);
  });

  it('keeps no copy that another server had already migrated', async () => {
    await runMigrations(release('old', ACCOUNTS));
    await client.execute("INSERT INTO user VALUES ('owner')");
    const execute = client.execute.bind(client);
    vi.spyOn(client, 'execute').mockImplementation(async (statement) => {
      if (JSON.stringify(statement).includes('VACUUM')) {
        await execute('CREATE TABLE extra (id text)');
        await execute("INSERT INTO __drizzle_migrations (hash, created_at) VALUES ('theirs', 1001)");
      }
      return execute(statement);
    });

    await runMigrations(release('new', ACCOUNTS, 'CREATE TABLE extra (id text)'));

    expect(readdirSync(path.join(dir, 'backups'))).toEqual([]);
  });

  it('makes no copy of a database without accounts', async () => {
    await runMigrations(release('old', ACCOUNTS));
    await runMigrations(release('new', ACCOUNTS, 'CREATE TABLE extra (id text)'));
    expect(existsSync(path.join(dir, 'backups'))).toBe(false);
  });

  it('changes nothing when there is no room for the copy, and says so', async () => {
    await runMigrations(release('old', ACCOUNTS));
    await client.execute("INSERT INTO user VALUES ('owner')");
    vi.mocked(statfs).mockResolvedValue({ bavail: 100, blocks: 1000, bsize: 1024 } as Awaited<ReturnType<typeof statfs>>);

    await expect(runMigrations(release('new', ACCOUNTS, 'CREATE TABLE extra (id text)'))).rejects.toThrow(
      /The database was not updated, since no copy of it could be made first\. There is no room in .+backups/,
    );
    expect(await tables()).not.toContain('extra');
    expect(readdirSync(path.join(dir, 'backups'))).toEqual([]);
  });
});
