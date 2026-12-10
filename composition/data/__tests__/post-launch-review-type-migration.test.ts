import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as dbSchema from '@/db/schema';
import { decodeRow } from '../db-codec/codec';
import { postLaunchReviewCodec } from '../db-codec/post-launch-review';
import { openOlderDatabase, type OlderDatabase } from './older-database';

const MIGRATION = '0003_post_launch_review_type';

let older: OlderDatabase;

/** Reviews saved before the column: one for a completed project, one for an active one. */
beforeAll(async () => {
  older = await openOlderDatabase(MIGRATION);
  await older.client.execute({
    sql: 'INSERT INTO projects (id, name, status) VALUES (?, ?, ?), (?, ?, ?)',
    args: ['done', 'Done', 'completed', 'open', 'Open', 'active'],
  });
  await older.client.execute({
    sql: `INSERT INTO postLaunchReviews (id, projectId, metFinancialObjectives, reviewerName, reviewDate, createdAt)
          VALUES (?, ?, 1, 'R', '2025-06-01', ?), (?, ?, 0, 'R', '2025-06-01', ?)`,
    args: ['plr-done', 'done', Date.parse('2025-06-01T00:00:00Z'), 'plr-open', 'open', Date.parse('2025-06-01T00:00:00Z')],
  });

  await older.migrateToCurrent();
});

afterAll(() => older.close());

describe(`migration ${MIGRATION} (G-06)`, () => {
  it('reads a review as Final when its project is completed, else Initial, as withReviewType does', async () => {
    // Read as the Drizzle DAL reads (dal-server.ts).
    const rows = await older.db.select().from(dbSchema.postLaunchReviews);
    const decoded = rows.map((row) => decodeRow(postLaunchReviewCodec, row));

    expect(decoded.map((review) => [review?.id, review?.reviewType])).toEqual([
      ['plr-done', 'final'],
      ['plr-open', 'initial'],
    ]);
  });
});
