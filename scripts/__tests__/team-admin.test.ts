// @vitest-environment node
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

// Whoever runs the server types these commands, so they run here as they do there: in a process of their own.
const root = mkdtempSync(path.join(tmpdir(), 'app-team-admin-'));
const template = path.join(root, 'template.db');
let dir: string;
let file: string;
const servers: ChildProcess[] = [];

const addUser = (id: string) => `INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('${id}', '${id}', '${id}@example.test', 0, 0, 0)`;

/** Runs `statements` on the database as a server that goes on running does: its last changes stay in the -wal file. */
async function serve(...statements: string[]): Promise<ChildProcess> {
  const server = spawn(process.execPath, [
    '-e',
    `const { createClient } = require('@libsql/client');
     (async () => {
       const client = createClient({ url: process.argv[1], concurrency: 1 });
       for (const sql of ['PRAGMA journal_mode = WAL', ...process.argv.slice(2)]) await client.execute(sql);
       console.log('serving');
       setInterval(() => client, 1000);
     })();`,
    `file:${file}`,
    ...statements,
  ]);
  servers.push(server);
  await once(server.stdout, 'data');
  return server;
}

/** Ends it as a crash or a power cut does. */
async function stop(server: ChildProcess) {
  server.kill('SIGKILL');
  await once(server, 'exit');
}

function admin(args: string[], input?: Buffer, database = `file:${file}`) {
  const { status, stdout, stderr } = spawnSync(process.execPath, ['scripts/team-admin.mjs', ...args], { input: input ?? '', env: { ...process.env, PRISMOS_DB: database }, maxBuffer: 1e9 });
  return { status, stdout, text: `${args[0] === 'backup' ? '' : stdout.toString()}${stderr.toString()}` };
}

async function users(database = file): Promise<string[]> {
  const client = createClient({ url: `file:${database}` });
  const { rows } = await client.execute('SELECT id FROM user ORDER BY id');
  client.close();
  return rows.map((row) => String(row['id']));
}

beforeAll(async () => {
  const client = createClient({ url: `file:${template}`, concurrency: 1 });
  await migrate(drizzle(client), { migrationsFolder: 'drizzle' });
  await client.execute(addUser('owner'));
  client.close();
});

beforeEach(() => {
  dir = mkdtempSync(path.join(root, 'db-'));
  file = path.join(dir, 'team.db');
  copyFileSync(template, file);
});

afterEach(() => servers.splice(0).forEach((server) => server.kill('SIGKILL')));
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('team-admin', () => {
  it('backs up a running server, and restores it with the later database kept', async () => {
    const server = await serve(addUser('ann'));
    const backup = admin(['backup']);
    expect(backup).toMatchObject({ status: 0, text: 'Backed up 2 accounts and 0 projects.\n' });
    await stop(server);
    await stop(await serve(addUser('later')));

    const restored = admin(['restore'], backup.stdout);

    expect(restored.status).toBe(0);
    expect(restored.text).toContain('Restored 2 accounts and 0 projects.');
    expect(await users()).toEqual(['ann', 'owner']);
    const kept = readdirSync(dir).find((name) => /^team-replaced-.*\.db$/.test(name)) ?? '';
    expect(restored.text).toContain(path.join(dir, kept));
    expect(await users(path.join(dir, kept))).toEqual(['ann', 'later', 'owner']);
  });

  // A -wal file left beside the restored database would bring the old changes back, or hide the restored ones.
  it('leaves nothing of the old database beside the restored one', async () => {
    const backup = admin(['backup']).stdout;
    await stop(await serve(addUser('later')));
    expect(readdirSync(dir)).toContain('team.db-wal');

    expect(admin(['restore'], backup).status).toBe(0);

    expect(readdirSync(dir).filter((name) => !name.startsWith('team-replaced-'))).toEqual(['team.db']);
    expect(await users()).toEqual(['owner']);
  });

  it('keeps a damaged database with the file its last changes are in', async () => {
    const backup = admin(['backup']).stdout;
    await stop(await serve(addUser('later')));
    writeFileSync(file, 'damaged '.repeat(1000));

    expect(admin(['restore'], backup).status).toBe(0);

    expect(await users()).toEqual(['owner']);
    expect(readdirSync(dir).filter((name) => name.startsWith('team-replaced-'))).toEqual([expect.stringMatching(/\.db$/), expect.stringMatching(/\.db-shm$/), expect.stringMatching(/\.db-wal$/)]);
  });

  it('restores where there is no database yet, as on a new server', async () => {
    const backup = admin(['backup']).stdout;
    rmSync(file);
    expect(admin(['restore'], backup)).toMatchObject({ status: 0, text: 'Restored 1 account and 0 projects.\n' });
    expect(await users()).toEqual(['owner']);
  });

  it('refuses to restore while the server runs', async () => {
    const backup = admin(['backup']).stdout;
    const server = await serve(addUser('later'));
    expect(admin(['restore'], backup)).toMatchObject({ status: 1, text: 'The server is still running on this database. Stop it, then restore.\n' });
    await stop(server);
    expect(await users()).toEqual(['later', 'owner']);
    expect(readdirSync(dir).filter((name) => name.includes('restor') || name.includes('replaced'))).toEqual([]);
  });

  describe('refuses, and changes nothing, on', () => {
    async function changed(...statements: string[]): Promise<Buffer> {
      const other = path.join(dir, 'other.db');
      copyFileSync(template, other);
      const client = createClient({ url: `file:${other}`, concurrency: 1 });
      for (const sql of statements) await client.execute(sql);
      client.close();
      const bytes = readFileSync(other);
      rmSync(other);
      return bytes;
    }

    it.each([
      ['an empty file', async () => Buffer.alloc(0), 'It holds no team data.'],
      ['a file that is no database', async () => Buffer.from('<html>Not found</html>'.repeat(50)), 'It is not a whole database'],
      ['a file cut short', async () => readFileSync(template).subarray(0, 40_960), 'It is not a whole database'],
      ['a database without accounts', () => changed('DELETE FROM user'), 'It holds no team data.'],
      ['a database from a newer version', () => changed("INSERT INTO __drizzle_migrations (hash, created_at) VALUES ('later', 9999999999999)"), 'It comes from a newer version than this one.'],
    ])('%s', async (_what, bytes, reason) => {
      const result = admin(['restore'], await bytes());
      expect(result.status).toBe(1);
      expect(result.text).toContain(`Nothing was restored. ${reason}`);
      expect(readdirSync(dir)).toEqual(['team.db']);
      expect(await users()).toEqual(['owner']);
    });
  });

  it('checks the database in use, a copy by its name, and one from standard input', async () => {
    await serve(addUser('ann'));
    expect(admin(['check'])).toMatchObject({ status: 0, text: 'It is whole: 2 accounts and 0 projects.\n' });

    const copy = path.join(dir, 'copy.db');
    writeFileSync(copy, readFileSync(template));
    expect(admin(['check', copy])).toMatchObject({ status: 0, text: 'It is whole: 1 account and 0 projects.\n' });
    expect(admin(['check', '-'], readFileSync(template))).toMatchObject({ status: 0, text: 'It is whole: 1 account and 0 projects.\n' });
    expect(admin(['check', '-'], Buffer.alloc(0))).toMatchObject({ status: 1 });
  });

  it('backs up nothing that restore would refuse, and makes no database', () => {
    rmSync(file);
    expect(admin(['backup'])).toMatchObject({ status: 1, text: `There is no database at ${file}.\n` });
    expect(existsSync(file)).toBe(false);
    expect(admin(['backup'], undefined, 'libsql://team.example.test')).toMatchObject({ status: 1, text: expect.stringContaining('PRISMOS_DB') });
  });

  it('lists its commands when it does not know the one it is given', () => {
    const { status, text } = admin(['bakcup']);
    expect(status).toBe(1);
    for (const command of ['backup', 'check', 'restore']) expect(text).toContain(command);
  });
});
