import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import type { PostLaunchReview } from '@/modules/gates/model/post-launch-review';
import type { Scenario } from '@/modules/scenarios/model/scenario';
import { encodeRecord } from '../db-codec/codec';
import { ideaCodec } from '../db-codec/idea';
import { postLaunchReviewCodec } from '../db-codec/post-launch-review';
import { projectCodec } from '../db-codec/project';
import { scenarioCodec } from '../db-codec/scenario';
import { createDrizzleDAL } from '../dal-server';
import { openOlderDatabase, type OlderDatabase } from './older-database';

// The first of 35: 0017 to 0051 add a column for each field that had none.
const MIGRATION = '0017_add_projects_killedAt';

const submitted = '2026-03-04T05:06:07.890Z';
const created = '2026-04-10T00:00:00.000Z';
const idea: IdeaModel = {
  id: 'idea-before',
  title: 'Idea saved by an older version',
  description: '',
  submittedBy: 'Lee Park',
  submittedAt: submitted,
  status: 'submitted',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};
const review: PostLaunchReview = {
  id: 'review-before',
  projectId: 'before',
  reviewType: 'final',
  metFinancialObjectives: true,
  reviewedBy: 'Ana Ruiz',
  reviewedAt: created,
  createdAt: created,
  updatedAt: '2026-12-01T00:00:00.000Z',
};
const scenario: Scenario = {
  id: 'scenario-before',
  name: 'Scenario saved by an older version',
  includedProjectIds: [],
  createdAt: created,
  updatedAt: '2026-12-01T00:00:00.000Z',
};

let older: OlderDatabase;

/** A database from an older version, holding a row of each entity that gains columns, migrated to today. */
beforeAll(async () => {
  older = await openOlderDatabase(MIGRATION);
  await older.insertOlderRow('projects', encodeRecord(projectCodec, makeProject({ id: 'before' })));
  await older.insertOlderRow('ideas', encodeRecord(ideaCodec, idea));
  await older.insertOlderRow('ideas', { ...encodeRecord(ideaCodec, { ...idea, id: 'idea-undated' }), submittedAt: null });
  await older.insertOlderRow('postLaunchReviews', encodeRecord(postLaunchReviewCodec, review));
  await older.insertOlderRow('postLaunchReviews', {
    ...encodeRecord(postLaunchReviewCodec, { ...review, id: 'review-undated' }),
    createdAt: null,
    reviewDate: null,
  });
  await older.insertOlderRow('scenarios', encodeRecord(scenarioCodec, scenario));
  await older.insertOlderRow('scenarios', { ...encodeRecord(scenarioCodec, { ...scenario, id: 'scenario-undated' }), createdAt: null });
  await older.migrateToCurrent();
});

afterAll(() => older.close());

describe(`migrations ${MIGRATION} to 0051`, () => {
  it('reads a project saved before its columns, with empty sponsor, lead and stakeholders', async () => {
    const [project] = await createDrizzleDAL(older.db).projects.list();
    expect(project).toMatchObject({ id: 'before', sponsor: '', lead: '', stakeholders: [] });
    expect(project && 'killedAt' in project).toBe(false);
  });

  it('dates an idea saved before its timestamps by its submission, the same on every read', async () => {
    const dal = createDrizzleDAL(older.db);
    expect(await dal.ideas.get('idea-before')).toMatchObject({ createdAt: submitted, updatedAt: submitted });

    const undated = await dal.ideas.get('idea-undated');
    expect(undated?.createdAt).toBeDefined();
    expect(undated?.submittedAt).toBe(undated?.createdAt);
    expect(undated?.updatedAt).toBe(undated?.createdAt);
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(await dal.ideas.get('idea-undated')).toEqual(undated);
  });

  it('dates the last change of a post-launch review and a scenario saved before it by their creation', async () => {
    const dal = createDrizzleDAL(older.db);
    expect((await dal.postLaunchReviews.get('review-before'))?.updatedAt).toBe(created);
    expect((await dal.scenarios.get('scenario-before'))?.updatedAt).toBe(created);
  });

  it('dates a post-launch review and a scenario saved with no creation date once, at the migration', async () => {
    const dal = createDrizzleDAL(older.db);
    const undatedReview = await dal.postLaunchReviews.get('review-undated');
    const undatedScenario = await dal.scenarios.get('scenario-undated');
    expect(undatedReview?.updatedAt).toBe(undatedReview?.createdAt);
    expect(undatedReview?.reviewedAt).toBe(undatedReview?.createdAt);
    expect(undatedScenario?.updatedAt).toBe(undatedScenario?.createdAt);

    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(await dal.postLaunchReviews.get('review-undated')).toEqual(undatedReview);
    expect(await dal.scenarios.get('scenario-undated')).toEqual(undatedScenario);
  });
});
