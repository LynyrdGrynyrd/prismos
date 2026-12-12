import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { ScorecardRecord } from '@/modules/strategy/model';
import { encodeRecord } from '../db-codec/codec';
import { projectCodec } from '../db-codec/project';
import { createDrizzleDAL } from '../dal-server';
import { openOlderDatabase, type OlderDatabase } from './older-database';

// The first of three: 0014 adds scorecards, 0015 scorecardRaters, 0016 scorecardScores (S-09).
const MIGRATION = '0014_add_scorecards';

let older: OlderDatabase;

/** A database from before S-09, holding one project, migrated to today. */
beforeAll(async () => {
  older = await openOlderDatabase(MIGRATION);
  await older.insertOlderRow('projects', encodeRecord(projectCodec, makeProject({ id: 'before' })));
  await older.migrateToCurrent();
});

afterAll(() => older.close());

describe(`migrations ${MIGRATION} to 0016 (S-09)`, () => {
  it("stores a scorecard with its raters' scores on a project saved before them", async () => {
    const dal = createDrizzleDAL(older.db);
    expect(await dal.scorecards.list()).toEqual([]);
    const scorecard: ScorecardRecord = {
      id: 'scorecard-1',
      projectId: 'before',
      kind: 'vbs-2023',
      gateNumber: 3,
      raters: [{ id: 'gk-1', name: 'Ana Ruiz', role: 'gatekeeper', scores: { S1: 8, W6: 0 }, scoredAt: '2026-12-12T00:00:00.000Z' }],
      createdAt: '2026-12-12T00:00:00.000Z',
      updatedAt: '2026-12-12T00:00:00.000Z',
    };

    await dal.scorecards.create(scorecard);
    expect(await dal.scorecards.listByProject('before')).toEqual([scorecard]);

    // The project's delete cascades to its scorecard, raters and scores.
    await dal.projects.delete('before');
    expect(await dal.scorecards.list()).toEqual([]);
  });
});
