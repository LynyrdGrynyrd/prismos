import { produce } from 'immer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppStore } from '@/composition/store/index';
import type { DataAccessLayer } from '@/composition/data/dal';
import { localStorageDAL } from '@/composition/data/dal-client';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { useStore } from '@/composition/store/index';
import {
  editProject,
  flushQueuedPrismProjectWrites,
  persistPrismProjectUpdate,
  resetPrismProjectWriteQueueForTests,
  updateProject,
} from '../prism-project-write';

function makeLocalStorageMock() {
  const store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] ?? null),
    setItem: vi.fn((key: string, value: string) => { store[key] = value; }),
    removeItem: vi.fn((key: string) => { delete store[key]; }),
    clear: vi.fn(() => { Object.keys(store).forEach((key) => delete store[key]); }),
    get _store() { return store; },
  };
}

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

function makeProject(id: string, name = `Project ${id}`): PrismProject {
  return {
    id,
    portfolioId: 'portfolio-1',
    name,
    description: `Description for ${name}`,
    stage: 'development',
    gateNumber: 3,
    innovationType: 'adjacent',
    status: 'active',
    trl: 5,
    processVariant: 'full',
    trackType: 'commercial',
    sponsor: 'CTO',
    lead: 'PM One',
    teamMembers: [],
    stakeholders: [],
    prismEvaluations: [],
    financials: ZERO_FINANCIALS,
    tags: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

describe('prism-project-write', () => {
  let localStorage: ReturnType<typeof makeLocalStorageMock>;

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage = makeLocalStorageMock();
    vi.stubGlobal('localStorage', localStorage);
    resetDALForTests();
    resetPrismProjectWriteQueueForTests();
  });

  afterEach(() => {
    flushQueuedPrismProjectWrites();
    resetDALForTests();
    resetPrismProjectWriteQueueForTests();
    vi.useRealTimers();
  });

  it('writes the latest queued update through the localStorage DAL after the debounce', async () => {
    localStorage._store['prismos-prism-projects'] = JSON.stringify([makeProject('proj-1', 'First Draft')]);
    setDAL(localStorageDAL);

    persistPrismProjectUpdate('proj-1', makeProject('proj-1', 'Draft A'), vi.fn());
    persistPrismProjectUpdate('proj-1', makeProject('proj-1', 'Draft B'), vi.fn());

    vi.advanceTimersByTime(749);
    expect(localStorage.setItem).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    await Promise.resolve();

    expect(localStorage.setItem).toHaveBeenCalledTimes(1);
    expect(JSON.parse(localStorage._store['prismos-prism-projects'])).toMatchObject([
      { id: 'proj-1', name: 'Draft B' },
    ]);
  });

  it('settles an edit in the store at once and saves it after the debounce', async () => {
    localStorage._store['prismos-prism-projects'] = JSON.stringify([makeProject('proj-1')]);
    setDAL(localStorageDAL);
    useStore.setState({ prismProjects: [makeProject('proj-1')] });

    updateProject(useStore.setState, 'proj-1', (project) => {
      project.name = 'Renamed';
    });

    const edited = useStore.getState().prismProjects[0]!;
    expect(edited).toMatchObject({ name: 'Renamed' });
    expect(edited.updatedAt).not.toBe('2026-01-01T00:00:00.000Z');
    expect(localStorage.setItem).not.toHaveBeenCalled();

    vi.advanceTimersByTime(750);
    await Promise.resolve();

    expect(JSON.parse(localStorage._store['prismos-prism-projects'])).toMatchObject([
      { id: 'proj-1', name: 'Renamed', updatedAt: edited.updatedAt },
    ]);
  });

  it('refuses a stage move across a gate that no gate decision made', () => {
    setDAL(localStorageDAL);
    const project = makeProject('proj-1');
    useStore.setState({ prismProjects: [project] });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    updateProject(useStore.setState, 'proj-1', (draft) => {
      draft.stage = 'launch';
      draft.name = 'Renamed';
    });
    vi.runAllTimers();

    expect(useStore.getState().prismProjects[0]).toBe(project);
    expect(localStorage.setItem).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(expect.stringContaining('development to launch'));
  });

  it('lets a gate decision move the stage across a gate, at the gate it sets', () => {
    useStore.setState({ prismProjects: [makeProject('proj-1')] });

    useStore.setState(
      produce((state: AppStore) => {
        editProject(state, 'proj-1', (draft) => { draft.stage = 'testing'; draft.gateNumber = 4; }, { viaGateDecision: true });
      }),
    );

    expect(useStore.getState().prismProjects[0]).toMatchObject({ stage: 'testing', gateNumber: 4 });
  });

  it('refuses a process variant that has no stage for the project', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    useStore.setState({ prismProjects: [{ ...makeProject('proj-1'), stage: 'testing', gateNumber: 4 }] });

    useStore.setState(
      produce((state: AppStore) => {
        editProject(state, 'proj-1', (draft) => { draft.processVariant = 'td'; });
      }),
    );

    expect(useStore.getState().prismProjects[0]).toMatchObject({ processVariant: 'full', stage: 'testing' });
    expect(error).toHaveBeenCalled();
  });

  it('refuses a track its process variant does not serve, and moves both together (S-12)', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    useStore.setState({ prismProjects: [makeProject('proj-1')] });

    useStore.setState(
      produce((state: AppStore) => {
        editProject(state, 'proj-1', (draft) => { draft.trackType = 'ai-adoption'; });
      }),
    );
    expect(useStore.getState().prismProjects[0]).toMatchObject({ trackType: 'commercial', processVariant: 'full' });
    expect(error).toHaveBeenCalledWith(expect.stringContaining('ai-adoption track does not run on the full process'));

    useStore.setState(
      produce((state: AppStore) => {
        editProject(state, 'proj-1', (draft) => { draft.trackType = 'ai-adoption'; draft.processVariant = 'rapid'; });
      }),
    );
    expect(useStore.getState().prismProjects[0]).toMatchObject({ trackType: 'ai-adoption', processVariant: 'rapid', gateNumber: 2 });
    expect(useStore.getState().prismProjects[0]!.financials.ecv).toBeNull();
  });

  it('neither stamps nor saves an edit that changes nothing', () => {
    setDAL(localStorageDAL);
    const project = makeProject('proj-1');
    useStore.setState({ prismProjects: [project] });

    updateProject(useStore.setState, 'proj-1', () => {});
    vi.runAllTimers();

    expect(useStore.getState().prismProjects[0]).toBe(project);
    expect(localStorage.setItem).not.toHaveBeenCalled();
  });

  it('keeps only the latest DAL update per project within the debounce window', async () => {
    const update = vi.fn().mockResolvedValue(undefined);
    const dal: DataAccessLayer = {
      projects: {
        list: vi.fn(),
        get: vi.fn(),
        create: vi.fn(),
        update,
        delete: vi.fn(),
        bulkCreate: vi.fn(),
      },
      ideas: {
        list: vi.fn(),
        get: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      portfolio: {
        get: vi.fn(),
        upsert: vi.fn(),
      },
      gateReviews: {
        list: vi.fn(),
        listByProject: vi.fn(),
        get: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      scenarios: {
        list: vi.fn(),
        get: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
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
        list: vi.fn(),
        listByProject: vi.fn(),
        get: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      settings: {
        get: vi.fn(),
        set: vi.fn(),
      },
      replaceAll: vi.fn(),
    };
    setDAL(dal);

    persistPrismProjectUpdate('proj-1', makeProject('proj-1', 'Draft A'), vi.fn());
    persistPrismProjectUpdate('proj-1', makeProject('proj-1', 'Draft B'), vi.fn());
    persistPrismProjectUpdate('proj-2', makeProject('proj-2', 'Draft C'), vi.fn());

    expect(update).not.toHaveBeenCalled();

    vi.advanceTimersByTime(750);
    await Promise.resolve();

    expect(update).toHaveBeenCalledTimes(2);
    expect(update).toHaveBeenCalledWith('proj-1', expect.objectContaining({ name: 'Draft B' }));
    expect(update).toHaveBeenCalledWith('proj-2', expect.objectContaining({ name: 'Draft C' }));
  });
});
