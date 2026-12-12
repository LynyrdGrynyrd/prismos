import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as dbSchema from '@/db/schema';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { DEMO_PORTFOLIO } from '@/composition/demo/demo-portfolio';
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

  it('carries OKRs kept in the portfolio settings into the database as objectives, with the projects that serve them', async () => {
    const dal = await openCurrentDatabase();
    const okrs = [
      { id: 'okr-circular', objective: 'Grow circular-economy sales', keyResults: ['Three certified grades'] },
      { id: 'okr-speed', objective: 'Qualify faster', keyResults: [] },
    ];
    window.localStorage.setItem('prismos-prism-projects', JSON.stringify([makeProject({ id: 'p1', okrIds: ['okr-speed'] })]));
    window.localStorage.setItem(
      'prismos-prism-portfolio',
      JSON.stringify({ ...DEMO_PORTFOLIO, settings: { ...DEMO_PORTFOLIO.settings, okrs } }),
    );

    await migrateLocalStorageToDb(dal);

    expect((await dal.objectives.list()).map((o) => [o.id, o.title, o.keyResults.map((kr) => kr.title)])).toEqual([
      ['okr-circular', 'Grow circular-economy sales', ['Three certified grades']],
      ['okr-speed', 'Qualify faster', []],
    ]);
    expect((await dal.portfolio.get())?.settings).not.toHaveProperty('okrs');
    expect((await dal.projects.get('p1'))?.okrIds).toEqual(['okr-speed']);
  });

  it('carries the scorecards into the database, after the projects they belong to (S-09)', async () => {
    const dal = await openCurrentDatabase();
    window.localStorage.setItem('prismos-prism-projects', JSON.stringify([makeProject({ id: 'p1' })]));
    const scorecard = {
      id: 'sc-1',
      projectId: 'p1',
      kind: 'vbs-2023',
      gateNumber: 3,
      raters: [{ id: 'gk-1', name: 'Ana Ruiz', role: 'gatekeeper', scores: { S1: 8 }, scoredAt: '2026-12-12T00:00:00.000Z' }],
      createdAt: '2026-12-12T00:00:00.000Z',
      updatedAt: '2026-12-12T00:00:00.000Z',
    };
    window.localStorage.setItem('prismos-scorecards', JSON.stringify([scorecard]));

    await migrateLocalStorageToDb(dal);

    expect(await dal.scorecards.list()).toEqual([scorecard]);
  });
});
