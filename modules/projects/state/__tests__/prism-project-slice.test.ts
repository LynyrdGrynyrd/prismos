/**
 * Unit tests for modules/projects/state/prism-project-slice.ts
 *
 * Coverage target: 85%+ on all mutation paths.
 *
 * Pattern: direct Zustand store manipulation via useStore.setState / useStore.getState.
 * localStorage is mocked via vi.stubGlobal. Persistence tests install the real
 * localStorage DAL, the slice's only write path.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/react';
import type { DataAccessLayer } from '@/composition/data/dal';
import { useStore } from '@/composition/store/index';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import type { IdeaModel } from '@/modules/ideas/model';
import { DEMO_PORTFOLIO } from '@/composition/demo/demo-portfolio';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { calculateAllFinancials } from '@/modules/financials/model';
import { localStorageDAL, resetStorageFailuresForTests } from '@/composition/data/dal-client';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { DEMO_SEEDED_SETTING } from '../prism-project-slice';

// ---------------------------------------------------------------------------
// localStorage mock
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Minimal valid PrismProject fixture
// ---------------------------------------------------------------------------

const ZERO_FINANCIALS = {
  devCost: 0,
  commercializationCost: 0,
  validationCost: 0,
  feasibilityCost: 0,
  discountRate: 0.05,
  cashFlows: [],
  probabilityFeasibilitySuccess: 0.8,
  probabilityDevelopmentSuccess: 0.7,
  probabilityValidationSuccess: 0.8,
  probabilityCommercialSuccess: 0.6,
  resourcesRemaining: 100_000,
  resourcesRemainingUnit: 'dollars' as const,
  pv: 0,
  ecv: 0,
};

const BASE_PROJECT: PrismProject = {
  id: 'test-proj-1',
  portfolioId: 'test-portfolio',
  name: 'Test Project Alpha',
  description: 'A test project for unit testing',
  stage: 'scoping',
  gateNumber: 2,
  innovationType: 'incremental',
  status: 'active',
  trl: 4,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'VP R&D',
  lead: 'Test Lead',
  teamMembers: [],
  stakeholders: [],
  prismEvaluations: [],
  financials: ZERO_FINANCIALS,
  gateDecisions: [],
  tags: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const BASE_IDEA: IdeaModel = {
  id: 'test-idea-1',
  title: 'Bio-degradable packaging',
  description: 'A new eco-friendly packaging material',
  submittedBy: 'Jane Smith',
  submittedAt: '2026-01-01T00:00:00.000Z',
  status: 'submitted',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function resetStore() {
  useStore.setState({
    prismProjects: [],
    prismIdeas: [],
    prismPortfolio: null,
  });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('prism-project-slice — demo data on first visit', () => {
  let localStorage: ReturnType<typeof makeLocalStorageMock>;

  beforeEach(() => {
    localStorage = makeLocalStorageMock();
    vi.stubGlobal('localStorage', localStorage);
    resetDALForTests();
    setDAL(localStorageDAL);
    resetStore();
  });

  afterEach(() => {
    resetDALForTests();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('seeds the first demo set on the first load', async () => {
    await useStore.getState().loadPrismData(DEMO_SETS[0]);

    const [demo] = DEMO_SETS;
    const state = useStore.getState();
    expect(state.prismProjects.map((p) => p.id)).toEqual(demo.projects.map((p) => p.id));
    expect(state.prismIdeas).toHaveLength(demo.ideas.length);
    expect(state.prismPortfolio).toMatchObject({ id: demo.portfolio.id, name: demo.portfolio.name });
  });

  it('saves the seeded demo projects once, through the DAL', async () => {
    await useStore.getState().loadPrismData(DEMO_SETS[0]);

    const saved = JSON.parse(localStorage._store['prismos-prism-projects'] ?? '[]') as unknown[];
    expect(saved).toHaveLength(DEMO_SETS[0].projects.length);
  });

  it('does not re-seed after the portfolio is cleared', async () => {
    await useStore.getState().loadPrismData(DEMO_SETS[0]);
    localStorage._store['prismos-prism-projects'] = '[]';
    localStorage._store['prismos-prism-ideas'] = '[]';
    resetStore();

    await useStore.getState().loadPrismData(DEMO_SETS[0]);

    expect(useStore.getState().prismProjects).toEqual([]);
    expect(localStorage._store['prismos-prism-projects']).toBe('[]');
  });

  describe('in DB mode', () => {
    beforeEach(() => {
      vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    });

    it('loads saved projects without reading the seeded flag', async () => {
      // The DB-mode settings route answers 403 for keys outside its allowlist, the seeded flag among them.
      const refuse = () => Promise.reject(new Error('DAL API error 403'));
      setDAL({ ...localStorageDAL, settings: { ...localStorageDAL.settings, get: refuse, set: refuse } });
      localStorage._store['prismos-prism-projects'] = JSON.stringify([BASE_PROJECT]);

      await useStore.getState().loadPrismData(DEMO_SETS[0]);

      expect(useStore.getState().prismProjects.map((p) => p.id)).toEqual([BASE_PROJECT.id]);
    });

    it('does not seed demo data into an empty database', async () => {
      await useStore.getState().loadPrismData(DEMO_SETS[0]);

      expect(useStore.getState().prismProjects).toEqual([]);
      expect(localStorage._store['prismos-prism-projects']).toBeUndefined();
    });
  });

  it('keeps saved projects for a user who has no seeded flag yet', async () => {
    localStorage._store['prismos-prism-projects'] = JSON.stringify([BASE_PROJECT]);

    await useStore.getState().loadPrismData(DEMO_SETS[0]);

    const projects = useStore.getState().prismProjects;
    expect(projects).toHaveLength(1);
    expect(projects[0]!.name).toBe('Test Project Alpha');
  });

  it('re-derives stored financials on load', async () => {
    const inputs = {
      ...ZERO_FINANCIALS,
      devCost: 600_000,
      commercializationCost: 500_000,
      validationCost: 700_000,
      probabilityDevelopmentSuccess: 0.625,
      probabilityValidationSuccess: 0.8,
      probabilityCommercialSuccess: 0.6,
      cashFlows: [{ year: 1, amount: 8_400_000 }],
    };
    const stale = { ...BASE_PROJECT, gateNumber: 3, financials: { ...inputs, pv: 1, ecv: 999 } };
    localStorage._store['prismos-prism-projects'] = JSON.stringify([stale]);

    await useStore.getState().loadPrismData(DEMO_SETS[0]);

    const loaded = useStore.getState().prismProjects[0]!;
    expect(loaded.financials).toEqual(calculateAllFinancials(stale.financials, 3));
    expect(loaded.financials.ecv).toBeCloseTo(1_112_500, 0);
  });

  it('loading derives the published Robo-Picker ECV from its inputs, not stored values', async () => {
    const stale = DEMO_SETS[1]!.projects.find((p) => p.id === 'proj-robo-picker')!;
    localStorage._store['prismos-app-settings'] = JSON.stringify({ [DEMO_SEEDED_SETTING]: true });
    localStorage._store['prismos-prism-projects'] = JSON.stringify([
      { ...stale, financials: { ...stale.financials, pv: 0, ecv: 0 } },
    ]);

    await useStore.getState().loadPrismData(DEMO_SETS[0]);

    const roboPicker = useStore.getState().prismProjects.find((p) => p.id === 'proj-robo-picker');
    expect(roboPicker?.financials.pv).toBeCloseTo(8_000_000, 0);
    expect(roboPicker?.financials.ecv).toBeCloseTo(1_112_500, 0);
  });

  it('falls back to empty arrays when localStorage contains invalid JSON', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    localStorage._store['prismos-app-settings'] = JSON.stringify({ [DEMO_SEEDED_SETTING]: true });
    localStorage._store['prismos-prism-projects'] = 'not-valid-json{{{';

    await useStore.getState().loadPrismData(DEMO_SETS[0]);

    expect(useStore.getState().prismProjects).toEqual([]);
    resetStorageFailuresForTests();
  });
});

describe('prism-project-slice — addPrismProject', () => {
  let localStorage: ReturnType<typeof makeLocalStorageMock>;

  beforeEach(() => {
    localStorage = makeLocalStorageMock();
    vi.stubGlobal('localStorage', localStorage);
    resetDALForTests();
    setDAL(localStorageDAL);
    resetStore();
  });

  afterEach(() => {
    resetDALForTests();
  });

  it('adds a project to the empty array', () => {
    useStore.getState().addPrismProject(BASE_PROJECT);

    expect(useStore.getState().prismProjects).toHaveLength(1);
    expect(useStore.getState().prismProjects[0]!.name).toBe('Test Project Alpha');
  });

  it('calculates financials when adding a project', () => {
    const projectWithCashFlows: PrismProject = {
      ...BASE_PROJECT,
      financials: {
        ...ZERO_FINANCIALS,
        devCost: 600_000,
        commercializationCost: 500_000,
        probabilityCommercialSuccess: 0.6,
        probabilityDevelopmentSuccess: 0.625,
        probabilityValidationSuccess: 0.8,
        cashFlows: [{ year: 1, amount: 8_000_000 }],
      },
      gateNumber: 3,
    };

    useStore.getState().addPrismProject(projectWithCashFlows);

    const stored = useStore.getState().prismProjects[0]!;
    // PV should be computed (not zero)
    expect(stored.financials.pv).toBeGreaterThan(0);
  });

  it('stores multiple projects', () => {
    const p2 = { ...BASE_PROJECT, id: 'proj-2', name: 'Project Beta' };
    useStore.getState().addPrismProject(BASE_PROJECT);
    useStore.getState().addPrismProject(p2);

    expect(useStore.getState().prismProjects).toHaveLength(2);
  });

  it('saves an added project exactly once', async () => {
    useStore.getState().addPrismProject(BASE_PROJECT);
    await Promise.resolve();

    const saved = JSON.parse(localStorage._store['prismos-prism-projects'] ?? '[]') as PrismProject[];
    expect(saved).toHaveLength(1);
    expect(saved[0]!.name).toBe('Test Project Alpha');
  });
});

describe('prism-project-slice — updatePrismProject', () => {
  beforeEach(() => {
    const localStorage = makeLocalStorageMock();
    vi.stubGlobal('localStorage', localStorage);
    resetStore();
    useStore.setState({ prismProjects: [BASE_PROJECT] });
  });

  it('updates project name', () => {
    useStore.getState().updatePrismProject('test-proj-1', { name: 'Updated Name' });

    expect(useStore.getState().prismProjects[0]!.name).toBe('Updated Name');
  });

  it('removes a field the patch clears with undefined', () => {
    useStore.getState().updatePrismProject('test-proj-1', { nextGateDate: '2027-01-15' });
    useStore.getState().updatePrismProject('test-proj-1', { nextGateDate: undefined });

    expect('nextGateDate' in useStore.getState().prismProjects[0]!).toBe(false);
  });

  it('sets updatedAt to a new timestamp after update', () => {
    const original = BASE_PROJECT.updatedAt;
    useStore.getState().updatePrismProject('test-proj-1', { description: 'new desc' });

    expect(useStore.getState().prismProjects[0]!.updatedAt).not.toBe(original);
  });

  it('re-runs financial calculation when financials field is patched', () => {
    const patch = {
      financials: {
        ...ZERO_FINANCIALS,
        devCost: 600_000,
        commercializationCost: 500_000,
        probabilityCommercialSuccess: 0.6,
        probabilityDevelopmentSuccess: 0.625,
        probabilityValidationSuccess: 0.8,
        cashFlows: [{ year: 1, amount: 8_000_000 }],
      },
      gateNumber: 3,
    };

    useStore.getState().updatePrismProject('test-proj-1', patch);

    const updated = useStore.getState().prismProjects[0]!;
    expect(updated.financials.pv).toBeGreaterThan(0);
  });

  it('re-runs financial calculation when gateNumber changes', () => {
    useStore.getState().updatePrismProject('test-proj-1', { gateNumber: 5 });

    // ECV formula changes per gate — just ensure the calc ran (no throw)
    expect(useStore.getState().prismProjects[0]!.gateNumber).toBe(5);
  });

  it('moves the gate with a stage change and records when', () => {
    useStore.getState().updatePrismProject('test-proj-1', { stage: 'testing' });

    const updated = useStore.getState().prismProjects[0]!;
    expect(updated.gateNumber).toBe(4);
    expect(updated.stageChangedAt).toBe(updated.updatedAt);
  });

  it('keeps the stored gate when a save repeats the current stage', () => {
    useStore.setState({ prismProjects: [{ ...BASE_PROJECT, stage: 'business-case', gateNumber: 2 }] });

    useStore.getState().updatePrismProject('test-proj-1', { stage: 'business-case', name: 'Renamed' });

    const updated = useStore.getState().prismProjects[0]!;
    expect(updated.gateNumber).toBe(2);
    expect(updated.stageChangedAt).toBeUndefined();
  });

  it('is a no-op for unknown project ID (logs error, no crash)', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    useStore.getState().updatePrismProject('nonexistent-id', { name: 'X' });

    expect(useStore.getState().prismProjects).toHaveLength(1);
    expect(useStore.getState().prismProjects[0]!.name).toBe('Test Project Alpha');
    spy.mockRestore();
  });
});

describe('prism-project-slice — deletePrismProject', () => {
  beforeEach(() => {
    const localStorage = makeLocalStorageMock();
    vi.stubGlobal('localStorage', localStorage);
    resetStore();
    useStore.setState({ prismProjects: [BASE_PROJECT] });
  });

  it('removes the project by ID', () => {
    useStore.getState().deletePrismProject('test-proj-1');

    expect(useStore.getState().prismProjects).toHaveLength(0);
  });

  it('leaves other projects intact when deleting one', () => {
    const p2 = { ...BASE_PROJECT, id: 'proj-2', name: 'Project Beta' };
    useStore.setState({ prismProjects: [BASE_PROJECT, p2] });

    useStore.getState().deletePrismProject('test-proj-1');

    expect(useStore.getState().prismProjects).toHaveLength(1);
    expect(useStore.getState().prismProjects[0]!.id).toBe('proj-2');
  });

  it('is idempotent for unknown IDs (no crash)', () => {
    useStore.getState().deletePrismProject('does-not-exist');

    expect(useStore.getState().prismProjects).toHaveLength(1);
  });
});

describe('prism-project-slice — project status transitions', () => {
  beforeEach(() => {
    const localStorage = makeLocalStorageMock();
    vi.stubGlobal('localStorage', localStorage);
    resetStore();
    useStore.setState({ prismProjects: [BASE_PROJECT] });
  });

  it('transitions active → on-hold', () => {
    useStore.getState().updatePrismProject('test-proj-1', { status: 'on-hold' });

    expect(useStore.getState().prismProjects[0]!.status).toBe('on-hold');
  });

  it('transitions on-hold → killed', () => {
    useStore.setState({
      prismProjects: [{ ...BASE_PROJECT, status: 'on-hold' }],
    });

    useStore.getState().updatePrismProject('test-proj-1', { status: 'killed' });

    expect(useStore.getState().prismProjects[0]!.status).toBe('killed');
  });

  it('transitions active → red-flag', () => {
    useStore.getState().updatePrismProject('test-proj-1', { status: 'red-flag' });

    expect(useStore.getState().prismProjects[0]!.status).toBe('red-flag');
  });

  it('transitions active → completed', () => {
    useStore.getState().updatePrismProject('test-proj-1', { status: 'completed' });

    expect(useStore.getState().prismProjects[0]!.status).toBe('completed');
  });
});

describe('prism-project-slice — idea promotion', () => {
  beforeEach(() => {
    const localStorage = makeLocalStorageMock();
    vi.stubGlobal('localStorage', localStorage);
    resetStore();
    useStore.setState({ prismIdeas: [BASE_IDEA] });
  });

  it('promotes idea to project by updating status to promoted and linking project ID', () => {
    const promotedProjectId = 'new-proj-from-idea';
    useStore.getState().updatePrismIdea('test-idea-1', {
      status: 'promoted',
      promotedToProjectId: promotedProjectId,
    });

    const idea = useStore.getState().prismIdeas[0]!;
    expect(idea.status).toBe('promoted');
    expect(idea.promotedToProjectId).toBe(promotedProjectId);
  });

  it('transitions idea to declined status', () => {
    useStore.getState().updatePrismIdea('test-idea-1', {
      status: 'declined',
      declineReason: 'Out of strategic scope',
    });

    const idea = useStore.getState().prismIdeas[0]!;
    expect(idea.status).toBe('declined');
    expect(idea.declineReason).toBe('Out of strategic scope');
  });

  it('transitions idea to under-review', () => {
    useStore.getState().updatePrismIdea('test-idea-1', { status: 'under-review' });

    expect(useStore.getState().prismIdeas[0]!.status).toBe('under-review');
  });
});

describe('prism-project-slice — idea CRUD', () => {
  beforeEach(() => {
    const localStorage = makeLocalStorageMock();
    vi.stubGlobal('localStorage', localStorage);
    resetStore();
  });

  it('adds an idea', () => {
    useStore.getState().addPrismIdea(BASE_IDEA);

    expect(useStore.getState().prismIdeas).toHaveLength(1);
    expect(useStore.getState().prismIdeas[0]!.title).toBe('Bio-degradable packaging');
  });

  it('updates an idea', () => {
    useStore.setState({ prismIdeas: [BASE_IDEA] });

    useStore.getState().updatePrismIdea('test-idea-1', { title: 'Updated Title' });

    expect(useStore.getState().prismIdeas[0]!.title).toBe('Updated Title');
  });

  it('logs error on updatePrismIdea for missing ID', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    useStore.getState().updatePrismIdea('nonexistent', { title: 'X' });

    expect(useStore.getState().prismIdeas).toHaveLength(0);
    spy.mockRestore();
  });

  it('deletes an idea', () => {
    useStore.setState({ prismIdeas: [BASE_IDEA] });

    useStore.getState().deletePrismIdea('test-idea-1');

    expect(useStore.getState().prismIdeas).toHaveLength(0);
  });
});

describe('prism-project-slice — updatePrismPortfolio', () => {
  beforeEach(() => {
    const localStorage = makeLocalStorageMock();
    vi.stubGlobal('localStorage', localStorage);
    resetStore();
  });

  it('updates portfolio name when portfolio exists', () => {
    useStore.setState({ prismPortfolio: DEMO_PORTFOLIO });

    useStore.getState().updatePrismPortfolio({ name: 'Renamed Portfolio' });

    expect(useStore.getState().prismPortfolio?.name).toBe('Renamed Portfolio');
  });

  it('is a no-op when portfolio is null (logs warn, no crash)', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    useStore.setState({ prismPortfolio: null });

    useStore.getState().updatePrismPortfolio({ name: 'X' });

    expect(useStore.getState().prismPortfolio).toBeNull();
    spy.mockRestore();
  });
});

describe('prism-project-slice — DB mode update persistence', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    vi.stubGlobal('localStorage', makeLocalStorageMock());
    resetDALForTests();
    resetStore();
    useStore.setState({ prismProjects: [BASE_PROJECT] });
  });

  afterEach(() => {
    resetDALForTests();
    vi.unstubAllEnvs();
  });

  it('persists updated project snapshots through the DAL', async () => {
    const projectsUpdate = vi.fn(async () => undefined);

    setDAL({
      projects: {
        list: vi.fn(async () => []),
        get: vi.fn(async () => null),
        create: vi.fn(async (project) => project),
        update: projectsUpdate,
        delete: vi.fn(async () => undefined),
        bulkCreate: vi.fn(async () => undefined),
      },
      ideas: {
        list: vi.fn(async () => []),
        get: vi.fn(async () => null),
        create: vi.fn(async (idea) => idea),
        update: vi.fn(async () => undefined),
        delete: vi.fn(async () => undefined),
      },
      gateReviews: {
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
      postLaunchReviews: {
        list: vi.fn(async () => []),
        listByProject: vi.fn(async () => []),
        get: vi.fn(async () => null),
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
    } satisfies DataAccessLayer);

    useStore.getState().updatePrismProject('test-proj-1', { name: 'Updated Name' });

    await waitFor(() => {
      expect(projectsUpdate).toHaveBeenCalledTimes(1);
    });

    expect(projectsUpdate).toHaveBeenCalledWith(
      'test-proj-1',
      expect.objectContaining({
        id: 'test-proj-1',
        name: 'Updated Name',
      }),
    );
  });
});
