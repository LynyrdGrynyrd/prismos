import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as dbSchema from '@/db/schema';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { resetStorageFailuresForTests } from '../dal-client';
import { createDrizzleDAL } from '../dal-server';
import { migrateLocalStorageToDb } from '../migrate-localstorage';

let dir: string;
let close: () => void;

/** A database at the current schema, as a first DB-mode boot finds it. */
async function openCurrentDatabase() {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prismos-first-boot-'));
  const client = createClient({ url: `file:${path.join(dir, 'current.db')}` });
  const db = drizzle(client, { schema: dbSchema });
  await migrate(db, { migrationsFolder: path.resolve(process.cwd(), 'drizzle') });
  close = () => client.close();
  return createDrizzleDAL(db);
}

describe('migrateLocalStorageToDb', () => {
  beforeEach(() => {
    resetStorageFailuresForTests();
    window.localStorage.clear();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('carries a post-launch review saved before G-06 into the database with its review type', async () => {
    const dal = await openCurrentDatabase();
    window.localStorage.setItem(
      'prismos-prism-projects',
      JSON.stringify([makeProject({ id: 'done', stage: 'post-launch', status: 'completed' })]),
    );
    window.localStorage.setItem(
      'prismos-post-launch-reviews',
      JSON.stringify([
        {
          id: 'plr-done',
          projectId: 'done',
          metFinancialObjectives: true,
          reviewedBy: 'R',
          reviewedAt: '2025-06-01',
          createdAt: '2025-06-01T00:00:00Z',
          updatedAt: '2025-06-01T00:00:00Z',
        },
      ]),
    );

    await migrateLocalStorageToDb(dal);

    expect((await dal.postLaunchReviews.list()).map((r) => [r.id, r.reviewType])).toEqual([['plr-done', 'final']]);
  });
});
