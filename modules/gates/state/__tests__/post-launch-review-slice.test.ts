import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/react';
import { DEMO_IDEAS, DEMO_PORTFOLIO, DEMO_PROJECTS } from '@/composition/demo/demo-portfolio';
import type { DataAccessLayer } from '@/composition/data/dal';
import type { PostLaunchReview } from '@/modules/gates/model/post-launch-review';
import { setDAL, resetDALForTests } from '@/composition/store/dal-provider';
import { useStore } from '@/composition/store/index';

function makeLocalStorageMock() {
  const store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] ?? null),
    setItem: vi.fn((key: string, value: string) => {
      store[key] = value;
    }),
    removeItem: vi.fn((key: string) => {
      delete store[key];
    }),
    clear: vi.fn(() => {
      Object.keys(store).forEach((key) => delete store[key]);
    }),
  };
}

const { hitRateMet: _hitRateMet, ...DEMO_PROJECT } = DEMO_PROJECTS[0]!;
const BASE_PROJECT = { ...DEMO_PROJECT, postLaunchReviewComplete: false };

const EXISTING_REVIEW: PostLaunchReview = {
  id: 'plr-existing',
  projectId: BASE_PROJECT.id,
  reviewType: 'initial',
  metFinancialObjectives: true,
  reviewedBy: 'Reviewer',
  reviewedAt: '2026-04-10T00:00:00.000Z',
  createdAt: '2026-04-10T00:00:00.000Z',
  updatedAt: '2026-04-10T00:00:00.000Z',
};

function resetStore() {
  useStore.setState({
    prismProjects: [],
    prismIdeas: [],
    prismPortfolio: null,
    postLaunchReviews: [],
  });
}

function makeMockDal() {
  const projectsUpdate = vi.fn(async () => undefined);
  const postLaunchCreate = vi.fn(async (review: PostLaunchReview) => review);
  const postLaunchUpdate = vi.fn(async (_id: string, _review: PostLaunchReview) => undefined);
  const postLaunchDelete = vi.fn(async () => undefined);

  const dal = {
    projects: {
      list: vi.fn(async () => [DEMO_PROJECTS[0]!]),
      get: vi.fn(async () => DEMO_PROJECTS[0]!),
      create: vi.fn(async (project) => project),
      update: projectsUpdate,
      delete: vi.fn(async () => undefined),
      saveTogether: vi.fn(async () => undefined),
    },
    ideas: {
      list: vi.fn(async () => [DEMO_IDEAS[0]!]),
      get: vi.fn(async () => DEMO_IDEAS[0]!),
      create: vi.fn(async (idea) => idea),
      update: vi.fn(async () => undefined),
      delete: vi.fn(async () => undefined),
    },
    gateReviews: {
      record: vi.fn(async () => undefined),
      list: vi.fn(async () => []),
      listByProject: vi.fn(async () => []),
      get: vi.fn(async () => null),
      create: vi.fn(async (review) => review),
      update: vi.fn(async () => undefined),
      delete: vi.fn(async () => undefined),
    },
    scenarios: {
      list: vi.fn(async () => []),
      get: vi.fn(async () => null),
      create: vi.fn(async (scenario) => scenario),
      update: vi.fn(async () => undefined),
      delete: vi.fn(async () => undefined),
    },
    objectives: {
      list: vi.fn(async () => []),
      get: vi.fn(async () => null),
      create: vi.fn(async (objective) => objective),
      update: vi.fn(async () => undefined),
      delete: vi.fn(async () => undefined),
    },
    scorecards: {
      list: vi.fn(async () => []),
      listByProject: vi.fn(async () => []),
      get: vi.fn(async () => null),
      create: vi.fn(async (scorecard) => scorecard),
      update: vi.fn(async () => undefined),
      delete: vi.fn(async () => undefined),
    },
    postLaunchReviews: {
      list: vi.fn(async () => []),
      listByProject: vi.fn(async () => []),
      get: vi.fn(async () => null),
      create: postLaunchCreate,
      update: postLaunchUpdate,
      delete: postLaunchDelete,
    },
    portfolio: {
      get: vi.fn(async () => DEMO_PORTFOLIO),
      upsert: vi.fn(async () => undefined),
    },
    settings: {
      get: vi.fn(async () => undefined),
      set: vi.fn(async () => undefined),
    },
    replaceAll: vi.fn(async () => undefined),
  } satisfies DataAccessLayer;

  return {
    dal,
    spies: {
      projectsUpdate,
      postLaunchCreate,
      postLaunchUpdate,
      postLaunchDelete,
    },
  };
}

describe('post-launch-review-slice', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    vi.stubGlobal('localStorage', makeLocalStorageMock());
    resetDALForTests();
    resetStore();
  });

  afterEach(() => {
    resetDALForTests();
    vi.unstubAllEnvs();
  });

  // A failed read used to mark the reviews loaded and empty: every count built on them then read as fact.
  it('leaves the reviews unloaded after a failed read, and reads again on the next load', async () => {
    const { dal } = makeMockDal();
    const list = vi.fn()
      .mockRejectedValueOnce(new Error('503'))
      .mockResolvedValueOnce([EXISTING_REVIEW]);
    dal.postLaunchReviews.list = list;
    setDAL(dal);
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    useStore.setState({ isPostLaunchReviewsHydrated: false });

    await useStore.getState().loadPostLaunchReviews();
    expect(useStore.getState().isPostLaunchReviewsHydrated).toBe(false);
    expect(consoleError).toHaveBeenCalledTimes(1);

    await useStore.getState().loadPostLaunchReviews();
    expect(list).toHaveBeenCalledTimes(2);
    expect(useStore.getState().isPostLaunchReviewsHydrated).toBe(true);
    expect(useStore.getState().postLaunchReviews).toEqual([EXISTING_REVIEW]);
    consoleError.mockRestore();
  });

  it('persists parent prism project flags when adding a review in DB mode', async () => {
    const { dal, spies } = makeMockDal();
    setDAL(dal);
    useStore.setState({ prismProjects: [{ ...BASE_PROJECT }] });

    useStore.getState().addPostLaunchReview({
      projectId: BASE_PROJECT.id,
      reviewType: 'initial',
      metFinancialObjectives: true,
      reviewedBy: 'Jane Reviewer',
      reviewedAt: '2026-04-11T00:00:00.000Z',
    });

    await waitFor(() => {
      expect(spies.postLaunchCreate).toHaveBeenCalledTimes(1);
      expect(spies.projectsUpdate).toHaveBeenCalledTimes(1);
    });

    expect(spies.projectsUpdate).toHaveBeenCalledWith(
      BASE_PROJECT.id,
      expect.objectContaining({
        id: BASE_PROJECT.id,
        postLaunchReviewComplete: true,
        hitRateMet: true,
      }),
    );
    expect(useStore.getState().prismProjects[0]).toMatchObject({
      postLaunchReviewComplete: true,
      hitRateMet: true,
    });
  });

  it('writes the launch date to the project; an Initial review leaves it open', async () => {
    const { dal, spies } = makeMockDal();
    setDAL(dal);
    const project = { ...BASE_PROJECT, stage: 'post-launch' as const, status: 'active' as const };
    useStore.setState({ prismProjects: [project] });

    useStore.getState().addPostLaunchReview({
      projectId: project.id,
      reviewType: 'initial',
      metFinancialObjectives: false,
      actualLaunchDate: '2026-02-03',
      reviewedBy: 'Jane Reviewer',
      reviewedAt: '2026-08-01',
    });

    await waitFor(() => expect(spies.projectsUpdate).toHaveBeenCalledTimes(1));
    const saved = useStore.getState().prismProjects[0]!;
    expect(saved).toMatchObject({ actualLaunchDate: '2026-02-03', status: 'active', hitRateMet: false });
    expect(saved).not.toHaveProperty('completedAt');
    expect(spies.projectsUpdate).toHaveBeenCalledWith(project.id, expect.objectContaining({ actualLaunchDate: '2026-02-03' }));
  });

  it('completes the project on a Final review, and records when', async () => {
    const { dal, spies } = makeMockDal();
    setDAL(dal);
    const project = { ...BASE_PROJECT, stage: 'post-launch' as const, status: 'active' as const };
    useStore.setState({ prismProjects: [project] });

    useStore.getState().addPostLaunchReview({
      projectId: project.id,
      reviewType: 'final',
      metFinancialObjectives: true,
      reviewedBy: 'Jane Reviewer',
      reviewedAt: '2027-02-01',
    });

    await waitFor(() => expect(spies.projectsUpdate).toHaveBeenCalledTimes(1));
    const saved = useStore.getState().prismProjects[0]!;
    expect(saved.status).toBe('completed');
    expect(saved.completedAt).toEqual(expect.any(String));
    expect(useStore.getState().postLaunchReviews[0]).toMatchObject({ reviewType: 'final' });
  });

  it('persists parent prism project hit-rate changes when updating a review in DB mode', async () => {
    const { dal, spies } = makeMockDal();
    setDAL(dal);
    useStore.setState({
      prismProjects: [{ ...BASE_PROJECT, postLaunchReviewComplete: true, hitRateMet: true }],
      postLaunchReviews: [{ ...EXISTING_REVIEW }],
    });

    useStore.getState().updatePostLaunchReview(EXISTING_REVIEW.id, {
      metFinancialObjectives: false,
    });

    await waitFor(() => {
      expect(spies.postLaunchUpdate).toHaveBeenCalledTimes(1);
      expect(spies.projectsUpdate).toHaveBeenCalledTimes(1);
    });

    expect(spies.projectsUpdate).toHaveBeenCalledWith(
      BASE_PROJECT.id,
      expect.objectContaining({
        id: BASE_PROJECT.id,
        postLaunchReviewComplete: true,
        hitRateMet: false,
      }),
    );
    expect(useStore.getState().prismProjects[0]).toMatchObject({
      postLaunchReviewComplete: true,
      hitRateMet: false,
    });
  });

  it('clears an emptied field, and carries a corrected launch date to the project', async () => {
    const { dal, spies } = makeMockDal();
    setDAL(dal);
    useStore.setState({
      prismProjects: [{ ...BASE_PROJECT, actualLaunchDate: '2026-02-03' }],
      postLaunchReviews: [{ ...EXISTING_REVIEW, lessonsLearned: 'Sample earlier.', actualLaunchDate: '2026-02-03' }],
    });

    useStore.getState().updatePostLaunchReview(EXISTING_REVIEW.id, { lessonsLearned: undefined, actualLaunchDate: '2026-03-01' });

    await waitFor(() => expect(spies.postLaunchUpdate).toHaveBeenCalledTimes(1));
    const saved = spies.postLaunchUpdate.mock.calls[0]![1];
    expect(saved).not.toHaveProperty('lessonsLearned');
    expect(saved).toMatchObject({ actualLaunchDate: '2026-03-01' });
    expect(useStore.getState().prismProjects[0]).toMatchObject({ actualLaunchDate: '2026-03-01' });
  });

  it('keeps the verdict of the review that stands when another is corrected or deleted', () => {
    const { dal } = makeMockDal();
    setDAL(dal);
    const initial: PostLaunchReview = { ...EXISTING_REVIEW, id: 'plr-initial', reviewType: 'initial', metFinancialObjectives: false, reviewedAt: '2026-06-01' };
    const final: PostLaunchReview = { ...EXISTING_REVIEW, id: 'plr-final', reviewType: 'final', metFinancialObjectives: true, reviewedAt: '2027-02-01' };
    useStore.setState({
      prismProjects: [{ ...BASE_PROJECT, stage: 'post-launch', status: 'completed', postLaunchReviewComplete: true, hitRateMet: true }],
      postLaunchReviews: [initial, final],
    });

    useStore.getState().updatePostLaunchReview('plr-initial', { metFinancialObjectives: false, lessonsLearned: 'Sample earlier.' });
    expect(useStore.getState().prismProjects[0]).toMatchObject({ hitRateMet: true });

    useStore.getState().deletePostLaunchReview('plr-final');
    expect(useStore.getState().prismProjects[0]).toMatchObject({ hitRateMet: false, status: 'active', postLaunchReviewComplete: true });
  });

  it('reopens the project when its last Final review is deleted', async () => {
    const { dal, spies } = makeMockDal();
    setDAL(dal);
    const final: PostLaunchReview = { ...EXISTING_REVIEW, id: 'plr-final', reviewType: 'final' };
    useStore.setState({
      prismProjects: [
        { ...BASE_PROJECT, stage: 'post-launch', status: 'completed', completedAt: '2027-02-01T00:00:00.000Z', postLaunchReviewComplete: true },
      ],
      postLaunchReviews: [{ ...EXISTING_REVIEW }, final],
    });

    useStore.getState().deletePostLaunchReview(final.id);

    await waitFor(() => expect(spies.projectsUpdate).toHaveBeenCalledTimes(1));
    const saved = useStore.getState().prismProjects[0]!;
    expect(saved).toMatchObject({ status: 'active', postLaunchReviewComplete: true });
    expect(saved).not.toHaveProperty('completedAt');
  });

  it('persists parent prism project flag resets when deleting the last review in DB mode', async () => {
    const { dal, spies } = makeMockDal();
    setDAL(dal);
    useStore.setState({
      prismProjects: [{ ...BASE_PROJECT, postLaunchReviewComplete: true, hitRateMet: true }],
      postLaunchReviews: [{ ...EXISTING_REVIEW }],
    });

    useStore.getState().deletePostLaunchReview(EXISTING_REVIEW.id);

    await waitFor(() => {
      expect(spies.postLaunchDelete).toHaveBeenCalledTimes(1);
      expect(spies.projectsUpdate).toHaveBeenCalledTimes(1);
    });

    expect(spies.projectsUpdate).toHaveBeenCalledWith(
      BASE_PROJECT.id,
      expect.objectContaining({
        id: BASE_PROJECT.id,
        postLaunchReviewComplete: false,
      }),
    );
    expect(useStore.getState().prismProjects[0]).toMatchObject({ postLaunchReviewComplete: false });
    expect('hitRateMet' in useStore.getState().prismProjects[0]!).toBe(false);
  });
});
