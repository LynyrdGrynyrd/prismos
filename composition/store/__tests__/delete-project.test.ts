import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localStorageDAL, resetStorageFailuresForTests } from '@/composition/data/dal-client';
import { useStore } from '@/composition/store';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import type { PostLaunchReview } from '@/modules/gates/model/post-launch-review';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import type { ScorecardRecord } from '@/modules/strategy/model';
import type { Scenario } from '@/modules/scenarios/model/scenario';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

const STAMP = '2026-12-01T00:00:00.000Z';

const idea = (id: string, promotedToProjectId: string): IdeaModel => ({
  id,
  title: id,
  description: 'An idea',
  submittedBy: 'Alice',
  submittedAt: STAMP,
  status: 'promoted',
  promotedToProjectId,
  createdAt: STAMP,
  updatedAt: STAMP,
});

const review = (id: string, projectId: string): GateReviewRecord => ({
  id,
  projectId,
  gateNumber: 3,
  reviewDate: '2026-11-01',
  attendees: [],
  deliverables: [],
  mustMeet: [],
  shouldMeet: [],
  decision: 'go',
  rationale: 'Go.',
  createdAt: STAMP,
  updatedAt: STAMP,
});

const postLaunch = (id: string, projectId: string): PostLaunchReview => ({
  id,
  projectId,
  reviewType: 'initial',
  actualRevenue12m: 1,
  projectedRevenue12m: 1,
  actualTotalCost: 1,
  projectedTotalCost: 1,
  actualLaunchDate: '2026-03-01',
  targetLaunchDate: '2026-02-15',
  metFinancialObjectives: true,
  lessonsLearned: 'Fine.',
  lessonTags: [],
  reviewedBy: 'Alice',
  reviewedAt: STAMP,
  createdAt: STAMP,
  updatedAt: STAMP,
});

const scenario: Scenario = {
  id: 's1',
  name: 'Both',
  includedProjectIds: ['gone', 'kept'],
  createdAt: STAMP,
  updatedAt: STAMP,
};

const scorecard = (id: string, projectId: string): ScorecardRecord => ({
  id,
  projectId,
  kind: 'vbs-2023',
  gateNumber: 3,
  raters: [],
  createdAt: STAMP,
  updatedAt: STAMP,
});

describe('the store\'s deleteProject', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    resetDALForTests();
    resetStorageFailuresForTests();
    setDAL(localStorageDAL);
    useStore.setState({
      prismProjects: [makeProject({ id: 'gone' }), makeProject({ id: 'kept' })],
      prismIdeas: [idea('idea-gone', 'gone'), idea('idea-kept', 'kept')],
      gateReviews: [review('r-gone', 'gone'), review('r-kept', 'kept')],
      postLaunchReviews: [postLaunch('pl-gone', 'gone'), postLaunch('pl-kept', 'kept')],
      scenarios: [scenario],
      scorecards: [scorecard('sc-gone', 'gone'), scorecard('sc-kept', 'kept')],
    });
    window.localStorage.setItem('prismos-prism-ideas', JSON.stringify(useStore.getState().prismIdeas));
  });

  afterEach(() => resetDALForTests());

  it('leaves nothing in the store pointing at the deleted project', () => {
    useStore.getState().deleteProject('gone');

    const state = useStore.getState();
    expect(state.prismProjects.map((p) => p.id)).toEqual(['kept']);
    expect(state.gateReviews.map((r) => r.id)).toEqual(['r-kept']);
    expect(state.postLaunchReviews.map((r) => r.id)).toEqual(['pl-kept']);
    expect(state.scenarios[0]?.includedProjectIds).toEqual(['kept']);
    expect(state.scorecards.map((s) => s.id)).toEqual(['sc-kept']);
    expect(state.prismIdeas.find((i) => i.id === 'idea-kept')?.promotedToProjectId).toBe('kept');
  });

  it('keeps the promoting idea promoted, without the link, in the store and in storage', async () => {
    await useStore.getState().deleteProject('gone');

    const inStore = useStore.getState().prismIdeas.find((i) => i.id === 'idea-gone');
    expect(inStore?.status).toBe('promoted');
    expect(inStore && 'promotedToProjectId' in inStore).toBe(false);
    const stored: IdeaModel[] = JSON.parse(window.localStorage.getItem('prismos-prism-ideas') ?? '[]');
    expect(stored.find((i) => i.id === 'idea-gone')).not.toHaveProperty('promotedToProjectId');
    expect(toast.success).toHaveBeenCalledWith('Project deleted');
  });

  it('puts the project and everything that points at it back when the delete is refused', async () => {
    const { prismProjects, gateReviews, postLaunchReviews, scenarios, scorecards, prismIdeas } = useStore.getState();
    const refuse = vi.fn().mockRejectedValue(new Error('offline'));
    setDAL({ ...localStorageDAL, projects: { ...localStorageDAL.projects, delete: refuse } });
    // The load says how a refused write puts a project back.
    window.localStorage.setItem('prismos-prism-projects', JSON.stringify(prismProjects));
    await useStore.getState().loadPrismData();

    await useStore.getState().deleteProject('gone');

    const state = useStore.getState();
    const ids = (records: { id: string }[]) => records.map((record) => record.id).sort();
    expect(ids(state.prismProjects)).toEqual(ids(prismProjects));
    expect(ids(state.gateReviews)).toEqual(ids(gateReviews));
    expect(ids(state.postLaunchReviews)).toEqual(ids(postLaunchReviews));
    expect(ids(state.scorecards)).toEqual(ids(scorecards));
    expect(state.scenarios).toEqual(scenarios);
    expect(state.prismIdeas).toEqual(prismIdeas);
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('“Test Project” could not be deleted, so it is back.');
  });
});
