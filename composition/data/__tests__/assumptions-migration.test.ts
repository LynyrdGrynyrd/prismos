import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import * as dbSchema from '@/db/schema';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { ProjectAssumption } from '@/modules/projects/model';
import { decodeRow, encodeRecord } from '../db-codec/codec';
import { projectCodec } from '../db-codec/project';
import { openOlderDatabase, type OlderDatabase } from './older-database';

const MIGRATION = '0061_add_projects_assumptions';

let older: OlderDatabase;

/** A project saved before the column: today's row without it. */
beforeAll(async () => {
  older = await openOlderDatabase(MIGRATION);
  await older.insertOlderRow('projects', encodeRecord(projectCodec, makeProject({ id: 'before' })));
  await older.migrateToCurrent();
});

afterAll(() => older.close());

describe(`migration ${MIGRATION}`, () => {
  it('reads a project saved before the column with no assumptions', async () => {
    const [row] = await older.db.select().from(dbSchema.projects).where(eq(dbSchema.projects.id, 'before'));
    const project = decodeRow(projectCodec, row!);
    expect(project?.id).toBe('before');
    expect(project).not.toHaveProperty('assumptions');
  });

  it('keeps the assumptions written after it', async () => {
    const assumption: ProjectAssumption = { id: 'a1', text: 'Converters pay the premium', test: 'Price interviews', gate: 3, result: { held: false, note: '1 of 5 would', at: '2026-12-20T00:00:00.000Z' }, createdAt: '2026-12-16T00:00:00.000Z' };
    await older.db.insert(dbSchema.projects).values(encodeRecord(projectCodec, makeProject({ id: 'after', assumptions: [assumption] })));
    const [row] = await older.db.select().from(dbSchema.projects).where(eq(dbSchema.projects.id, 'after'));
    expect(decodeRow(projectCodec, row!)?.assumptions).toEqual([assumption]);
  });
});
