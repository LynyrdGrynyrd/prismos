import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as dbSchema from '@/db/schema';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { DEMO_GATE_REVIEWS, DEMO_PORTFOLIO } from '@/composition/demo/demo-portfolio';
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

  it('carries a post-launch review saved by an older version into the database with its review type', async () => {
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

  const put = (key: string, records: unknown) => window.localStorage.setItem(key, JSON.stringify(records));
  const idea = (id: string) => ({ id, title: id, description: '', submittedBy: 'Lee', submittedAt: '2026-12-01T00:00:00.000Z', status: 'submitted', createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' });

  // One refused record must not stop the rest, nor bring the copy back on the next boot: each
  // boot after it undid the settings and deletes the team had made since.
  it('copies the rest when one record is refused, and does not run again', async () => {
    const dal = await openCurrentDatabase();
    put('prismos-prism-projects', [makeProject({ id: 'p1' }), makeProject({ id: 'p2' })]);
    put('prismos-prism-ideas', [idea('refused'), idea('kept')]);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const refusing = {
      ...dal,
      ideas: { ...dal.ideas, create: async (record: Parameters<typeof dal.ideas.create>[0]) => (record.id === 'refused' ? Promise.reject(new Error('400')) : dal.ideas.create(record)) },
    };

    expect(await migrateLocalStorageToDb(refusing)).toEqual({ migrated: 3, failed: 1, orphans: 0 });
    expect((await dal.ideas.list()).map((i) => i.id)).toEqual(['kept']);
    expect((await dal.projects.list()).map((p) => p.id)).toEqual(['p1', 'p2']);
    expect(await dal.settings.get('prismos-migration-done')).toBe(true);
  });

  it("leaves a stored portfolio as the team has it, and adds only what the database does not hold", async () => {
    const dal = await openCurrentDatabase();
    const team = { ...DEMO_PORTFOLIO, id: 'team', settings: { ...DEMO_PORTFOLIO.settings, npviLookbackYears: 9 } };
    await dal.portfolio.upsert(team);
    await dal.projects.create(makeProject({ id: 'p1', name: 'As the team has it' }));
    put('prismos-prism-projects', [makeProject({ id: 'p1', name: 'As this browser has it' }), makeProject({ id: 'p2' })]);
    put('prismos-prism-portfolio', DEMO_PORTFOLIO);

    expect(await migrateLocalStorageToDb(dal)).toEqual({ migrated: 1, failed: 0, orphans: 0 });

    expect(await dal.portfolio.get()).toMatchObject({ id: 'team', settings: { npviLookbackYears: 9 } });
    expect((await dal.projects.get('p1'))?.name).toBe('As the team has it');
  });

  // Until December 2026 deleting a project left its reviews behind.
  it('leaves out what a deleted project left behind, and counts it apart from what was refused', async () => {
    const dal = await openCurrentDatabase();
    put('prismos-prism-projects', [makeProject({ id: 'p1' })]);
    put('prismos-gate-reviews', [
      { ...DEMO_GATE_REVIEWS[0], id: 'g1', projectId: 'p1' },
      { ...DEMO_GATE_REVIEWS[0], id: 'g2', projectId: 'deleted' },
    ]);
    const at = '2026-12-01T00:00:00.000Z';
    put('prismos-scenarios', [{ id: 's1', name: 'Base', includedProjectIds: ['p1', 'deleted'], createdAt: at, updatedAt: at }]);

    expect(await migrateLocalStorageToDb(dal)).toEqual({ migrated: 3, failed: 0, orphans: 1 });

    expect((await dal.gateReviews.list()).map((review) => review.id)).toEqual(['g1']);
    expect((await dal.scenarios.list())[0]?.includedProjectIds).toEqual(['p1']);
  });

  it('carries the scorecards into the database, after the projects they belong to', async () => {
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
