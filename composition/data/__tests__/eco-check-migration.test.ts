import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import * as dbSchema from '@/db/schema';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import type { PostLaunchReview } from '@/modules/gates/model/post-launch-review';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { decodeRow, encodeRecord } from '../db-codec/codec';
import { gateReviewCodec } from '../db-codec/gate-review';
import { postLaunchReviewCodec } from '../db-codec/post-launch-review';
import { projectCodec } from '../db-codec/project';
import { openOlderDatabase, type OlderDatabase } from './older-database';

const MIGRATION = '0007_add_gateReviews_ecoCheck';
const NOW = '2026-11-20T10:00:00.000Z';

const review = (id: string): GateReviewRecord => ({
  id, projectId: 'p1', gateNumber: 4, reviewDate: '2026-11-20', attendees: [], deliverables: [],
  decision: 'go', rationale: 'Go.', mustMeet: [], shouldMeet: [], createdAt: NOW, updatedAt: NOW,
});
const postLaunch = (id: string): PostLaunchReview => ({
  id, projectId: 'p1', reviewType: 'final', metFinancialObjectives: true, reviewedBy: 'Ana', reviewedAt: NOW,
  createdAt: NOW, updatedAt: NOW,
});

let older: OlderDatabase;

/** Reviews saved before the columns: today's rows without them. */
beforeAll(async () => {
  older = await openOlderDatabase(MIGRATION);
  await older.insertOlderRow('projects', encodeRecord(projectCodec, makeProject({ id: 'p1' })));
  await older.insertOlderRow('gateReviews', encodeRecord(gateReviewCodec, review('gr-before')));
  await older.insertOlderRow('postLaunchReviews', encodeRecord(postLaunchReviewCodec, postLaunch('pl-before')));
  await older.migrateToCurrent();
});

afterAll(() => older.close());

describe(`migrations ${MIGRATION} and 0008_add_postLaunchReviews_ecoCheck (G-13)`, () => {
  it('reads reviews saved before the columns with no eco-design check', async () => {
    const [gate] = await older.db.select().from(dbSchema.gateReviews).where(eq(dbSchema.gateReviews.id, 'gr-before'));
    const [after] = await older.db.select().from(dbSchema.postLaunchReviews).where(eq(dbSchema.postLaunchReviews.id, 'pl-before'));
    expect(decodeRow(gateReviewCodec, gate!)).not.toHaveProperty('ecoCheck');
    expect(decodeRow(postLaunchReviewCodec, after!)).not.toHaveProperty('ecoCheck');
  });

  it('keeps the answers written after it', async () => {
    const ecoCheck = [{ item: 'full-lca' as const, answer: 'no' as const, note: 'Booked for March' }];
    await older.db.insert(dbSchema.gateReviews).values(encodeRecord(gateReviewCodec, { ...review('gr-after'), ecoCheck }));
    const afterLaunch = [{ item: 'actual-impact' as const, answer: 'yes' as const }];
    await older.db.insert(dbSchema.postLaunchReviews).values(encodeRecord(postLaunchReviewCodec, { ...postLaunch('pl-after'), ecoCheck: afterLaunch }));

    const [gate] = await older.db.select().from(dbSchema.gateReviews).where(eq(dbSchema.gateReviews.id, 'gr-after'));
    const [after] = await older.db.select().from(dbSchema.postLaunchReviews).where(eq(dbSchema.postLaunchReviews.id, 'pl-after'));
    expect(decodeRow(gateReviewCodec, gate!)?.ecoCheck).toEqual(ecoCheck);
    expect(decodeRow(postLaunchReviewCodec, after!)?.ecoCheck).toEqual(afterLaunch);
  });
});
