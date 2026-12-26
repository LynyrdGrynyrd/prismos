// @vitest-environment node
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readdirSync, readlinkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { settings } from '@/db/schema';
import type { Db } from '@/db/client';

const dir = mkdtempSync(path.join(tmpdir(), 'prismos-client-'));
const file = path.join(dir, 'client.db');
let db: Db;
let close: () => void;

beforeAll(async () => {
  vi.stubEnv('PRISMOS_DB', `file:${file}`);
  const { getDb, getDbClient } = await import('@/db/client');
  db = getDb()!;
  close = () => getDbClient()?.close();
  await db.run(sql`CREATE TABLE settings (id text PRIMARY KEY, key text UNIQUE NOT NULL, value text)`);
});

afterAll(() => {
  close();
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

const pragma = async (name: string) => Object.values((await db.all<Record<string, unknown>>(sql.raw(`PRAGMA ${name}`)))[0] ?? {})[0];
const stored = async () => (await db.select().from(settings)).map((row) => row.key).sort();

describe('the database client', () => {
  it('keeps its connection set up, after a transaction too', async () => {
    // synchronous 2 is FULL: a save that was answered survives a power cut.
    const expected = { busy_timeout: 5000, foreign_keys: 1, synchronous: 2, journal_mode: 'wal' };
    const read = async () => Object.fromEntries(await Promise.all(Object.keys(expected).map(async (name) => [name, await pragma(name)])));

    expect(await read()).toEqual(expected);
    await db.transaction(async (tx) => {
      await tx.run(sql`SELECT 1`);
    });
    expect(await read()).toEqual(expected);
  });

  it('runs transactions and writes started together one after the other', async () => {
    const add = (key: string) => db.insert(settings).values({ id: key, key });
    await Promise.all([
      db.transaction(async (tx) => {
        await tx.insert(settings).values({ id: 'a', key: 'a' });
        await tx.insert(settings).values({ id: 'b', key: 'b' });
      }),
      add('c'),
      db.transaction(async (tx) => {
        await tx.insert(settings).values({ id: 'd', key: 'd' });
      }),
      add('e'),
    ]);
    expect(await stored()).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('goes on after a transaction that failed', async () => {
    await expect(
      db.transaction(async (tx) => {
        await tx.insert(settings).values({ id: 'f', key: 'f' });
        throw new Error('changed my mind');
      }),
    ).rejects.toThrow('changed my mind');
    await db.insert(settings).values({ id: 'g', key: 'g' });
    expect(await stored()).toEqual(['a', 'b', 'c', 'd', 'e', 'g']);
  });

  it.runIf(process.platform === 'linux')('leaves no connection open behind a transaction', async () => {
    const open = () => readdirSync('/proc/self/fd').filter((fd) => {
      try {
        return readlinkSync(`/proc/self/fd/${fd}`).startsWith(file);
      } catch {
        return false; // The descriptor readdir itself used is closed by now.
      }
    });
    for (let i = 0; i < 50; i++) {
      await db.transaction(async (tx) => {
        await tx.run(sql`SELECT 1`);
      });
    }
    expect(open().length).toBeGreaterThan(0);
    expect(open().length).toBeLessThanOrEqual(5);
  });

  it('waits for another server process that is writing, instead of failing', async () => {
    const other = spawn(process.execPath, [
      '-e',
      `const { createClient } = require('@libsql/client');
       (async () => {
         const tx = await createClient({ url: process.argv[1] }).transaction('write');
         await tx.execute("INSERT INTO settings (id, key) VALUES ('other', 'other')");
         console.log('writing');
         setTimeout(() => tx.commit(), 400);
       })();`,
      `file:${file}`,
    ]);
    await once(other.stdout, 'data');
    await db.insert(settings).values({ id: 'h', key: 'h' });
    expect(await stored()).toEqual(expect.arrayContaining(['h', 'other']));
    other.kill();
  });
});
