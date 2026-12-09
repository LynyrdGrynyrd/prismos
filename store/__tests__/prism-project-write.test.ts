import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataAccessLayer } from '@/lib/dal';
import { localStorageDAL } from '@/lib/dal-client';
import type { PrismProject } from '@/types/prism-project';
import { resetDALForTests, setDAL } from '../dal-provider';
import {
  finalizePrismProjectUpdate,
  flushQueuedPrismProjectWrites,
  persistPrismProjectUpdate,
  resetPrismProjectWriteQueueForTests,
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
    gateDecisions: [],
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

  it('does not write storage when a project is finalized', () => {
    const project = makeProject('proj-1');
    setDAL(localStorageDAL);

    finalizePrismProjectUpdate({ prismProjects: [project] } as never, 'proj-1');
    vi.runAllTimers();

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
