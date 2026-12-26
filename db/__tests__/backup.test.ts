// @vitest-environment node
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { statfs } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createClient, type Client } from '@libsql/client';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('node:fs/promises', async (original) => {
  const real = await original<typeof import('node:fs/promises')>();
  return { ...real, statfs: vi.fn(real.statfs) };
});

const root = mkdtempSync(path.join(tmpdir(), 'app-backup-'));
const HOUR = 60 * 60 * 1000;
let dir: string;
let client: Client;
let backup: typeof import('@/db/backup');
const logged = vi.spyOn(console, 'error');

const copies = () => (existsSync(path.join(dir, 'backups')) ? readdirSync(path.join(dir, 'backups')).sort() : []);
const inCopy = async (name: string, sql: string) => {
  const copy = createClient({ url: `file:${path.join(dir, 'backups', name)}` });
  const { rows } = await copy.execute(sql);
  copy.close();
  return Object.values(rows[0] ?? {})[0];
};
const noRoom = { bavail: 100, blocks: 1000, bsize: 1024 } as Awaited<ReturnType<typeof statfs>>;

beforeEach(async () => {
  dir = mkdtempSync(path.join(root, 'db-'));
  vi.resetModules();
  vi.stubEnv('PRISMOS_DB', `file:${path.join(dir, 'team.db')}`);
  logged.mockReset().mockImplementation(() => {});
  client = (await import('@/db/client')).getDbClient()!;
  backup = await import('@/db/backup');
  await client.execute('CREATE TABLE user (id text)');
  await client.execute("INSERT INTO user VALUES ('owner')");
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'], now: new Date('2026-12-26T09:30:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
  client.close();
  vi.unstubAllEnvs();
  vi.mocked(statfs).mockReset();
});

afterAll(() => rmSync(root, { recursive: true, force: true }));


describe('copyDatabase', () => {
  it('copies one whole moment of a database that another process is writing', async () => {
    await client.execute('CREATE TABLE pairs (a integer, b integer)');
    const writer = spawn(process.execPath, [
      '-e',
      `const { createClient } = require('@libsql/client');
       (async () => {
         const client = createClient({ url: process.argv[1], timeout: 5000 });
         for (let i = 0; ; i++) {
           const tx = await client.transaction('write');
           await tx.execute({ sql: 'INSERT INTO pairs VALUES (?, NULL)', args: [i] });
           await tx.execute({ sql: 'UPDATE pairs SET b = a WHERE a = ?', args: [i] });
           await tx.commit();
           if (i === 20) console.log('writing');
         }
       })();`,
      `file:${path.join(dir, 'team.db')}`,
    ]);
    await once(writer.stdout, 'data');
    await backup.copyDatabase(client, 'copy.db');
    writer.kill();

    expect(await inCopy('copy.db', 'PRAGMA integrity_check')).toBe('ok');
    expect(await inCopy('copy.db', 'SELECT COUNT(*) FROM pairs')).toBeGreaterThan(20);
    expect(await inCopy('copy.db', 'SELECT COUNT(*) FROM pairs WHERE b IS NULL')).toBe(0);
    expect(copies()).toEqual(['copy.db']);
  });

  it('keeps the copies from other users of the machine', async () => {
    await backup.copyDatabase(client, 'copy.db');
    expect(statSync(path.join(dir, 'backups')).mode & 0o777).toBe(0o700);
  });
});

describe('keepDailyCopies', () => {
  it('makes one as the server starts and one each day after', async () => {
    await backup.keepDailyCopies();
    expect(copies()).toEqual(['daily-2026-12-26.db']);
    await client.execute("INSERT INTO user VALUES ('second')");
    vi.advanceTimersByTime(15 * HOUR);
    await vi.waitFor(() => expect(copies()).toEqual(['daily-2026-12-26.db', 'daily-2026-12-27.db']));
    expect(await inCopy('daily-2026-12-26.db', 'SELECT COUNT(*) FROM user')).toBe(1);
    expect(await inCopy('daily-2026-12-27.db', 'SELECT COUNT(*) FROM user')).toBe(2);
  });

  it('keeps 14: the 15th removes the oldest, and only a daily one', async () => {
    await backup.copyDatabase(client, 'before-0.0.1.db');
    for (let day = 1; day <= 14; day++) writeFileSync(path.join(dir, 'backups', `daily-2026-12-${String(day).padStart(2, '0')}.db`), '');
    await backup.keepDailyCopies();
    expect(copies()).toHaveLength(15);
    expect(copies()).toEqual(expect.arrayContaining(['before-0.0.1.db', 'daily-2026-12-02.db', 'daily-2026-12-26.db']));
    expect(copies()).not.toContain('daily-2026-12-01.db');
  });

  // Started by mistake on an empty database, the server would push out the copies of the real one.
  it('makes none of a database without accounts', async () => {
    await client.execute('DELETE FROM user');
    await backup.keepDailyCopies();
    expect(copies()).toEqual([]);
  });

  it('logs every failure, stops nothing else, tries again in an hour, and says when two failed in a row', async () => {
    vi.mocked(statfs).mockResolvedValue(noRoom);
    await backup.keepDailyCopies();
    expect(logged).toHaveBeenCalledTimes(1);
    expect(logged).toHaveBeenLastCalledWith(expect.stringContaining('No copy of the database was made'), expect.stringContaining('There is no room'));
    expect(backup.copiesFail()).toBe(false);

    vi.advanceTimersByTime(HOUR);
    await vi.waitFor(() => expect(logged).toHaveBeenCalledTimes(2));
    expect(backup.copiesFail()).toBe(true);

    vi.mocked(statfs).mockReset();
    vi.advanceTimersByTime(HOUR);
    await vi.waitFor(() => expect(backup.copiesFail()).toBe(false));
    expect(copies()).toEqual(['daily-2026-12-26.db']);
  });

  it('survives a database that does not answer', async () => {
    client.close();
    await expect(backup.keepDailyCopies()).resolves.toBeUndefined();
    expect(logged).toHaveBeenCalledTimes(1);
  });
});
