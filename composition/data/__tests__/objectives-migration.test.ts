import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { Objective } from '@/modules/strategy/model';
import { encodeRecord } from '../db-codec/codec';
import { projectCodec } from '../db-codec/project';
import { createDrizzleDAL } from '../dal-server';
import { openOlderDatabase, type OlderDatabase } from './older-database';

// The first of four: 0009 adds objectives, 0010 keyResults, 0011 the projects' okrIds column and 0013 (S-07)
// their keyResultIds column.
const MIGRATION = '0009_add_objectives';

let older: OlderDatabase;

/** A database from before S-04, holding one project, migrated to today. */
beforeAll(async () => {
  older = await openOlderDatabase(MIGRATION);
  await older.insertOlderRow('projects', encodeRecord(projectCodec, makeProject({ id: 'before' })));
  await older.migrateToCurrent();
});

afterAll(() => older.close());

describe(`migrations ${MIGRATION} to 0011 (S-04)`, () => {
  it('reads a project saved before them with no objective links', async () => {
    const project = await createDrizzleDAL(older.db).projects.get('before');
    expect(project?.id).toBe('before');
    expect(project).not.toHaveProperty('okrIds');
    expect(project).not.toHaveProperty('keyResultIds');
  });

  it('stores objectives with their key results, and project links, after them', async () => {
    const dal = createDrizzleDAL(older.db);
    const objective: Objective = {
      id: 'okr-speed',
      portfolioId: 'portfolio-1',
      title: 'Cut time to first order',
      owner: '',
      period: '2027',
      sortOrder: 0,
      keyResults: [{ id: 'okr-speed-kr-1', title: 'Median sample-to-first-order', unit: 'months', baseline: 14, target: 9, current: 12, dueDate: null }],
      createdAt: '2026-12-01T09:00:00.000Z',
      updatedAt: '2026-12-01T09:00:00.000Z',
    };
    await dal.objectives.create(objective);
    expect(await dal.objectives.list()).toEqual([objective]);

    await dal.projects.update('before', { ...makeProject({ id: 'before' }), okrIds: ['okr-speed'], keyResultIds: ['okr-speed-kr-1'] });
    expect(await dal.projects.get('before')).toMatchObject({ okrIds: ['okr-speed'], keyResultIds: ['okr-speed-kr-1'] });
  });
});
