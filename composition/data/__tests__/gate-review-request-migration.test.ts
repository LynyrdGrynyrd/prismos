import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { InValue } from '@libsql/client';
import { eq } from 'drizzle-orm';
import * as dbSchema from '@/db/schema';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { decodeRow, encodeRecord } from '../db-codec/codec';
import { projectCodec } from '../db-codec/project';
import { openOlderDatabase, type OlderDatabase } from './older-database';

const MIGRATION = '0004_add_projects_gate_review_requested_at';

let older: OlderDatabase;

/** A project saved before the column: today's row without it. */
beforeAll(async () => {
  older = await openOlderDatabase(MIGRATION);
  const row: Record<string, unknown> = { ...encodeRecord(projectCodec, makeProject({ id: 'before' })) };
  delete row['gateReviewRequestedAt'];
  const columns = Object.keys(row);
  await older.client.execute({
    sql: `INSERT INTO projects (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    args: Object.values(row) as InValue[],
  });
  await older.migrateToCurrent();
});

afterAll(() => older.close());

describe(`migration ${MIGRATION} (G-11)`, () => {
  it('reads a project saved before the column with no request', async () => {
    const [row] = await older.db.select().from(dbSchema.projects).where(eq(dbSchema.projects.id, 'before'));
    const project = decodeRow(projectCodec, row!);
    expect(project?.id).toBe('before');
    expect(project).not.toHaveProperty('gateReviewRequestedAt');
  });

  it('keeps a request written after it', async () => {
    const project = makeProject({ id: 'after', gateReviewRequestedAt: '2026-12-10' });
    await older.db.insert(dbSchema.projects).values(encodeRecord(projectCodec, project));
    const [row] = await older.db.select().from(dbSchema.projects).where(eq(dbSchema.projects.id, 'after'));
    expect(decodeRow(projectCodec, row!)?.gateReviewRequestedAt).toBe('2026-12-10');
  });
});
