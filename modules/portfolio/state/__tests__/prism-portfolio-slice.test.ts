import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataAccessLayer } from '@/composition/data/dal';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { useStore } from '@/composition/store/index';
import { portfolioAnalytics, type Portfolio } from '@/modules/portfolio/model/prism-portfolio';

describe('default portfolio settings', () => {
  it("asks Gate 3 for Cooper's 65-point PRISM score, not a Ps percentage", () => {
    const gate3 = useStore.getState().portfolioSettings.gateTemplates['3'];
    expect(gate3?.shouldMeet).toContain('PRISM score ≥ 65');
    expect(gate3?.shouldMeet.some((criterion) => criterion.includes('Ps'))).toBe(false);
  });

  it('asks Gate 2 for the same 65-point score', () => {
    const gate2 = useStore.getState().portfolioSettings.gateTemplates['2'];
    expect(gate2?.shouldMeet).toContain('PRISM score ≥ 65');
    expect(gate2?.shouldMeet.some((criterion) => criterion.includes('Ps'))).toBe(false);
  });

  it('asks nothing that compares dollars with a rate', () => {
    const criteria = Object.values(useStore.getState().portfolioSettings.gateTemplates).flatMap((gate) => [...gate.mustMeet, ...gate.shouldMeet]);
    expect(criteria.filter((criterion) => /hurdle/i.test(criterion))).toEqual([]);
  });
});

describe('settings saves say whether they were stored', () => {
  const upsert = vi.fn<(portfolio: Portfolio) => Promise<void>>();
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    setDAL({ portfolio: { upsert, get: () => Promise.resolve(null) } } as unknown as DataAccessLayer);
  });
  afterEach(() => {
    resetDALForTests();
    vi.restoreAllMocks();
  });

  it('resolves true once the portfolio record is written', async () => {
    upsert.mockResolvedValueOnce(undefined);
    await expect(useStore.getState().updateDiscountRate(0.07)).resolves.toBe(true);
  });

  it('stores the gate criteria on the portfolio record', async () => {
    upsert.mockResolvedValueOnce(undefined);
    const before = useStore.getState().portfolioSettings.gateTemplates;
    const templates = { ...before, '3': { mustMeet: ['Pilot in spec'], shouldMeet: [] } };
    await expect(useStore.getState().updateGateTemplates(templates)).resolves.toBe(true);
    expect(upsert.mock.lastCall![0].settings.gateTemplates).toEqual(templates);
    useStore.setState((state) => ({ portfolioSettings: { ...state.portfolioSettings, gateTemplates: before } }));
  });

  it('resolves false when the write is refused, as an unreadable stored record is', async () => {
    upsert.mockRejectedValueOnce(new Error('"prismos-prism-portfolio" could not be read'));
    await expect(useStore.getState().updateNpviLookbackYears(7)).resolves.toBe(false);
  });
});

describe('revenue and the gridlock threshold are shared portfolio settings', () => {
  const upsert = vi.fn<(portfolio: Portfolio) => Promise<void>>();
  const stored = (settings: Partial<Portfolio['settings']>): Portfolio => ({
    id: 'p',
    name: 'P',
    description: '',
    createdAt: '2026-12-14T00:00:00.000Z',
    updatedAt: '2026-12-14T00:00:00.000Z',
    strategicBuckets: [],
    settings: { ...useStore.getState().portfolioSettings, ...settings },
  });
  const useDal = (record: Portfolio | null) =>
    setDAL({
      projects: { list: () => Promise.resolve([]) },
      ideas: { list: () => Promise.resolve([]) },
      portfolio: { upsert, get: () => Promise.resolve(record) },
    } as unknown as DataAccessLayer);
  const analytics = () => portfolioAnalytics(useStore.getState().portfolioSettings);

  beforeEach(() => {
    upsert.mockReset();
    upsert.mockResolvedValue(undefined);
    window.localStorage.clear();
  });
  afterEach(() => resetDALForTests());

  it('saves each one on the portfolio record, for every browser to read', async () => {
    useDal(null);
    await expect(useStore.getState().setPortfolioRevenue(50_000_000)).resolves.toBe(true);
    await expect(useStore.getState().setGridlockThreshold(14)).resolves.toBe(true);
    expect(upsert.mock.calls.at(-1)?.[0].settings).toMatchObject({ portfolioRevenue: 50_000_000, gridlockThreshold: 14 });
    expect(analytics()).toEqual({ portfolioRevenue: 50_000_000, gridlockThreshold: 14 });
  });

  it('loads them from the record, and ignores what this browser kept before', async () => {
    window.localStorage.setItem('prismos-portfolio-analytics', JSON.stringify({ portfolioRevenue: 9, gridlockThreshold: 3 }));
    useDal(stored({ portfolioRevenue: 2_000_000, gridlockThreshold: 7 }));
    await useStore.getState().loadPrismData();
    expect(analytics()).toEqual({ portfolioRevenue: 2_000_000, gridlockThreshold: 7 });

    const { portfolioRevenue: _revenue, gridlockThreshold: _threshold, ...plain } = stored({}).settings;
    useDal({ ...stored({}), settings: plain });
    await useStore.getState().loadPrismData();
    expect(analytics()).toEqual({ portfolioRevenue: 0, gridlockThreshold: 10 });
  });

  it('saves portfolio name and industry preset, rejecting blank or overlong names', async () => {
    useDal(null);
    await expect(useStore.getState().updatePortfolioName('   ')).resolves.toBe(false);
    await expect(useStore.getState().updatePortfolioName('x'.repeat(121))).resolves.toBe(false);
    await expect(useStore.getState().updatePortfolioName('  North Star R&D  ')).resolves.toBe(true);
    expect(useStore.getState().prismPortfolio?.name).toBe('North Star R&D');
    expect(upsert.mock.calls.at(-1)?.[0].name).toBe('North Star R&D');

    await expect(useStore.getState().updateIndustryPreset('general-digital')).resolves.toBe(true);
    expect(useStore.getState().portfolioSettings.industryPreset).toBe('general-digital');
    expect(upsert.mock.calls.at(-1)?.[0].settings.industryPreset).toBe('general-digital');
  });
});
