import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import * as dbSchema from '@/db/schema';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { decodeRow, encodeRecord } from '../db-codec/codec';
import { projectCodec } from '../db-codec/project';
import { openOlderDatabase, type OlderDatabase } from './older-database';

const MIGRATION = '0006_add_projects_lcaStatus';

let older: OlderDatabase;

/** A project saved before the column: today's row without it. */
beforeAll(async () => {
  older = await openOlderDatabase(MIGRATION);
  await older.insertOlderRow('projects', encodeRecord(projectCodec, makeProject({ id: 'before' })));
  await older.migrateToCurrent();
});

afterAll(() => older.close());

describe(`migration ${MIGRATION} (G-13)`, () => {
  it('reads a project saved before the column with no LCA status', async () => {
    const [row] = await older.db.select().from(dbSchema.projects).where(eq(dbSchema.projects.id, 'before'));
    const project = decodeRow(projectCodec, row!);
    expect(project?.id).toBe('before');
    expect(project).not.toHaveProperty('lcaStatus');
  });

  it('keeps an LCA status written after it', async () => {
    const project = makeProject({ id: 'after', lcaStatus: 'preliminary' });
    await older.db.insert(dbSchema.projects).values(encodeRecord(projectCodec, project));
    const [row] = await older.db.select().from(dbSchema.projects).where(eq(dbSchema.projects.id, 'after'));
    expect(decodeRow(projectCodec, row!)?.lcaStatus).toBe('preliminary');
  });
});
