import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/react';
import { useStore } from '@/composition/store/index';
import { setDAL, resetDALForTests } from '@/composition/store/dal-provider';
import { DEMO_IDEAS, DEMO_PORTFOLIO, DEMO_PROJECTS } from '@/composition/demo/demo-portfolio';
import type { DataAccessLayer } from '@/composition/data/dal';
import type { Scenario } from '@/modules/scenarios/model/scenario';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import type { PostLaunchReview } from '@/modules/gates/model/post-launch-review';

function makeLocalStorageMock() {
  const store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] ?? null),
    setItem: vi.fn((key: string, value: string) => { store[key] = value; }),
    removeItem: vi.fn((key: string) => { delete store[key]; }),
    clear: vi.fn(() => { Object.keys(store).forEach((k) => delete store[k]); }),
    get _store() { return store; },
  };
}

const SCENARIO: Scenario = {
  id: 'sc-db',
  name: 'DB Scenario',
  includedProjectIds: [DEMO_PROJECTS[0]!.id],
  createdAt: '2026-04-10T00:00:00.000Z',
  updatedAt: '2026-04-10T00:00:00.000Z',
};

const GATE_REVIEW: GateReviewRecord = {
  id: 'gr-db',
  projectId: DEMO_PROJECTS[0]!.id,
  gateNumber: 3,
  reviewDate: '2026-04-10T00:00:00.000Z',
  attendees: [],
  deliverables: [],
  mustMeet: [],
  shouldMeet: [],
  decision: 'go',
  rationale: 'ready',
  createdAt: '2026-04-10T00:00:00.000Z',
  updatedAt: '2026-04-10T00:00:00.000Z',
};

const POST_LAUNCH_REVIEW: PostLaunchReview = {
  id: 'plr-db',
  projectId: DEMO_PROJECTS[0]!.id,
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
    portfolioSettings: {
      ...DEMO_PORTFOLIO.settings,
    },
    gateReviews: [],
    scenarios: [],
    postLaunchReviews: [],
  });
}

function makeMockDal(): DataAccessLayer {
  return {
    projects: {
      list: vi.fn(async () => [DEMO_PROJECTS[0]!]),
      get: vi.fn(async () => DEMO_PROJECTS[0]!),
      create: vi.fn(async (project) => project),
      update: vi.fn(async () => undefined),
      delete: vi.fn(async () => undefined),
      bulkCreate: vi.fn(async () => undefined),
    },
    ideas: {
      list: vi.fn(async () => [DEMO_IDEAS[0]!]),
      get: vi.fn(async () => DEMO_IDEAS[0]!),
      create: vi.fn(async (idea) => idea),
      update: vi.fn(async () => undefined),
      delete: vi.fn(async () => undefined),
    },
    gateReviews: {
      list: vi.fn(async () => [GATE_REVIEW]),
      listByProject: vi.fn(async () => [GATE_REVIEW]),
      get: vi.fn(async () => GATE_REVIEW),
      create: vi.fn(async (review) => review),
      update: vi.fn(async () => undefined),
      delete: vi.fn(async () => undefined),
    },
    scenarios: {
      list: vi.fn(async () => [SCENARIO]),
      get: vi.fn(async () => SCENARIO),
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
      list: vi.fn(async () => [POST_LAUNCH_REVIEW]),
      listByProject: vi.fn(async () => [POST_LAUNCH_REVIEW]),
      get: vi.fn(async () => POST_LAUNCH_REVIEW),
      create: vi.fn(async (review) => review),
      update: vi.fn(async () => undefined),
      delete: vi.fn(async () => undefined),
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
  };
}

describe('DB mode shared-data hydration', () => {
  let localStorage: ReturnType<typeof makeLocalStorageMock>;

  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    localStorage = makeLocalStorageMock();
    vi.stubGlobal('localStorage', localStorage);
    resetDALForTests();
    resetStore();
  });

  afterEach(() => {
    resetDALForTests();
    vi.unstubAllEnvs();
  });

  it('loads shared data from DAL and ignores conflicting localStorage values in DB mode', async () => {
    localStorage._store['prismos-prism-projects'] = JSON.stringify([{ id: 'local-only', name: 'Local' }]);
    localStorage._store['prismos-prism-ideas'] = JSON.stringify([{ id: 'local-idea', title: 'Local Idea' }]);
    localStorage._store['prismos-prism-portfolio'] = JSON.stringify({ id: 'local-portfolio', name: 'Local Portfolio' });
    localStorage._store['prismos-gate-reviews'] = JSON.stringify([{ id: 'local-gr' }]);
    localStorage._store['prismos-scenarios'] = JSON.stringify([{ id: 'local-scenario' }]);
    localStorage._store['prismos-post-launch-reviews'] = JSON.stringify([{ id: 'local-plr' }]);

    setDAL(makeMockDal());

    useStore.getState().loadPrismData();
    useStore.getState().loadPortfolioSettings();
    useStore.getState().loadGateReviews();
    useStore.getState().loadScenarios();
    useStore.getState().loadPostLaunchReviews();

    await waitFor(() => {
      expect(useStore.getState().prismProjects[0]?.id).toBe(DEMO_PROJECTS[0]!.id);
      expect(useStore.getState().prismIdeas[0]?.id).toBe(DEMO_IDEAS[0]!.id);
      expect(useStore.getState().prismPortfolio?.id).toBe(DEMO_PORTFOLIO.id);
      expect(useStore.getState().gateReviews[0]?.id).toBe(GATE_REVIEW.id);
      expect(useStore.getState().scenarios[0]?.id).toBe(SCENARIO.id);
      expect(useStore.getState().postLaunchReviews[0]?.id).toBe(POST_LAUNCH_REVIEW.id);
    });

    expect(localStorage.getItem).not.toHaveBeenCalledWith('prismos-prism-projects');
    expect(localStorage.getItem).not.toHaveBeenCalledWith('prismos-prism-ideas');
    expect(localStorage.getItem).not.toHaveBeenCalledWith('prismos-prism-portfolio');
    expect(localStorage.getItem).not.toHaveBeenCalledWith('prismos-gate-reviews');
    expect(localStorage.getItem).not.toHaveBeenCalledWith('prismos-scenarios');
    expect(localStorage.getItem).not.toHaveBeenCalledWith('prismos-post-launch-reviews');
  });
});
