import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import * as dbSchema from '@/db/schema';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { ProjectRisk } from '@/modules/projects/model';
import { decodeRow, encodeRecord } from '../db-codec/codec';
import { projectCodec } from '../db-codec/project';
import { openOlderDatabase, type OlderDatabase } from './older-database';

const MIGRATION = '0056_add_projects_risks';

let older: OlderDatabase;

/** A project saved before the column: today's row without it. */
beforeAll(async () => {
  older = await openOlderDatabase(MIGRATION);
  await older.insertOlderRow('projects', encodeRecord(projectCodec, makeProject({ id: 'before' })));
  await older.migrateToCurrent();
});

afterAll(() => older.close());

describe(`migration ${MIGRATION}`, () => {
  it('reads a project saved before the column with no risk register', async () => {
    const [row] = await older.db.select().from(dbSchema.projects).where(eq(dbSchema.projects.id, 'before'));
    const project = decodeRow(projectCodec, row!);
    expect(project?.id).toBe('before');
    expect(project).not.toHaveProperty('risks');
  });

  it('keeps a risk register written after it', async () => {
    const risk: ProjectRisk = { id: 'r1', title: 'Line trial slips', category: 'schedule', likelihood: 'high', impact: 'medium', status: 'open', createdAt: '2026-12-16T00:00:00.000Z' };
    await older.db.insert(dbSchema.projects).values(encodeRecord(projectCodec, makeProject({ id: 'after', risks: [risk] })));
    const [row] = await older.db.select().from(dbSchema.projects).where(eq(dbSchema.projects.id, 'after'));
    expect(decodeRow(projectCodec, row!)?.risks).toEqual([risk]);
  });
});
