// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs';
import { statfs } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Client } from '@libsql/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('node:fs/promises', async (original) => {
  const real = await original<typeof import('node:fs/promises')>();
  return { ...real, statfs: vi.fn(real.statfs) };
});

import { GET } from './route';

const dir = mkdtempSync(path.join(tmpdir(), 'app-ready-'));
const MB = 1024 * 1024;
const free = (bytes: number) => vi.mocked(statfs).mockResolvedValue({ bavail: bytes, blocks: 1024 * MB, bsize: 1 } as Awaited<ReturnType<typeof statfs>>);
const ready = async () => {
  const response = await GET();
  return { code: response.status, body: await response.json() };
};
let client: Client;

beforeAll(async () => {
  vi.stubEnv('PRISMOS_DB', `file:${path.join(dir, 'team.db')}`);
  client = (await import('@/db/client')).getDbClient()!;
  await client.execute('CREATE TABLE user (id text)');
});

beforeEach(() => void free(60 * MB));

afterAll(() => {
  client.close();
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

describe('/api/ready in DB mode', () => {
  it('is ready when the database answers and has room', async () => {
    expect(await ready()).toMatchObject({ code: 200, body: { status: 'ready', app: 'prismos', mode: 'db', backups: 'ok' } });
  });

  it('is not ready when the disk is nearly full, since every save would be refused', async () => {
    free(40 * MB);
    expect(await ready()).toMatchObject({ code: 503, body: { status: 'not-ready', problem: "The database's disk is nearly full." } });
  });

  it('is ready on a disk that does not say how much is free', async () => {
    vi.mocked(statfs).mockResolvedValue({ bavail: 0, blocks: 0, bsize: 4096 } as Awaited<ReturnType<typeof statfs>>);
    expect((await ready()).code).toBe(200);
  });

  it('says when two copies in a row have failed, and stays ready', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { copyBeforeReplace } = await import('@/db/backup');
    await copyBeforeReplace();
    free(1 * MB);
    await copyBeforeReplace();
    await copyBeforeReplace();
    free(60 * MB);
    expect(await ready()).toMatchObject({ code: 200, body: { status: 'ready', backups: 'failing' } });
    consoleError.mockRestore();
  });

  it('is not ready when the database does not answer', async () => {
    client.close();
    expect(await ready()).toMatchObject({ code: 503, body: { status: 'not-ready', problem: 'The database does not answer.' } });
  });
});
