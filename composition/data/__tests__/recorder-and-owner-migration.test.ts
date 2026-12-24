import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import * as dbSchema from '@/db/schema';
import { DEMO_GATE_REVIEWS } from '@/composition/demo/demo-portfolio';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { ScorecardRater } from '@/modules/strategy/model';
import { createDrizzleDAL } from '../dal-server';
import { encodeRecord } from '../db-codec/codec';
import { gateReviewCodec } from '../db-codec/gate-review';
import { projectCodec } from '../db-codec/project';
import { scorecardRaterCodec } from '../db-codec/scorecard';
import { openOlderDatabase, type OlderDatabase } from './older-database';

const MIGRATION = '0057_add_recordedBy_and_rater_userId';
const at = Date.parse('2026-12-01T00:00:00.000Z');
const review = { ...DEMO_GATE_REVIEWS[0]!, id: 'review-before', projectId: 'p1' };
const rater: ScorecardRater = { id: 'r1', name: 'Ana Ruiz', role: 'gatekeeper', scores: { S1: 8 }, scoredAt: '2026-12-01T00:00:00.000Z' };

let older: OlderDatabase;

/** A gate review and a scorecard saved before the two columns: today's rows without them. */
beforeAll(async () => {
  older = await openOlderDatabase(MIGRATION);
  await older.insertOlderRow('projects', encodeRecord(projectCodec, makeProject({ id: 'p1' })));
  await older.insertOlderRow('gateReviews', encodeRecord(gateReviewCodec, review));
  await older.insertOlderRow('scorecards', { id: 's1', projectId: 'p1', kind: 'vbs-2023', gateNumber: 3, createdAt: at, updatedAt: at });
  await older.insertOlderRow('scorecardRaters', { ...encodeRecord(scorecardRaterCodec, rater), scorecardId: 's1', sortOrder: 0 });
  await older.insertOlderRow('scorecardScores', { scorecardId: 's1', raterId: 'r1', itemId: 'S1', score: 8 });
  await older.migrateToCurrent();
});

afterAll(() => older.close());

describe(`migration ${MIGRATION}`, () => {
  it('keeps the reviews and scorecards saved before it, with no recorder and no owner', async () => {
    const dal = createDrizzleDAL(older.db);
    const stored = await dal.gateReviews.get('review-before');
    expect(stored).toMatchObject({ decision: review.decision, rationale: review.rationale });
    expect(stored).not.toHaveProperty('recordedBy');
    expect((await dal.scorecards.get('s1'))?.raters).toStrictEqual([rater]);
  });

  it('keeps both once written', async () => {
    const dal = createDrizzleDAL(older.db);
    await dal.gateReviews.create({ ...review, id: 'review-after', recordedBy: 'Ana Ruiz' });
    expect((await dal.gateReviews.get('review-after'))?.recordedBy).toBe('Ana Ruiz');
    await older.db.update(dbSchema.scorecardRaters).set({ userId: 'u1' }).where(eq(dbSchema.scorecardRaters.id, 'r1'));
    expect((await dal.scorecards.get('s1'))?.raters[0]?.userId).toBe('u1');
  });
});
