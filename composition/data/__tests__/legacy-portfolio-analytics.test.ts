import { beforeEach, describe, expect, it } from 'vitest';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { STORAGE_KEYS } from '@/platform/storage/client-storage';
import { getStorageFailures, localStorageDAL, resetStorageFailuresForTests } from '../dal-client';

const LEGACY_KEY = 'prismos-portfolio-analytics';
const [demo] = DEMO_SETS;

describe('localStorage: revenue and the gridlock threshold this browser kept in an older version', () => {
  beforeEach(() => {
    resetStorageFailuresForTests();
    window.localStorage.clear();
  });

  it('fill the portfolio settings that have neither', async () => {
    window.localStorage.setItem(STORAGE_KEYS.portfolio, JSON.stringify(demo.portfolio));
    window.localStorage.setItem(LEGACY_KEY, JSON.stringify({ portfolioRevenue: 30_000_000, gridlockThreshold: 8 }));

    const portfolio = await localStorageDAL.portfolio.get();

    expect(portfolio?.settings).toMatchObject({ portfolioRevenue: 30_000_000, gridlockThreshold: 8 });
    expect(getStorageFailures()).toEqual([]);
  });

  it('never replace values the settings hold, and an unreadable old value changes nothing', async () => {
    const own = { ...demo.portfolio, settings: { ...demo.portfolio.settings, portfolioRevenue: 1, gridlockThreshold: 2 } };
    window.localStorage.setItem(STORAGE_KEYS.portfolio, JSON.stringify(own));
    window.localStorage.setItem(LEGACY_KEY, JSON.stringify({ portfolioRevenue: 30_000_000, gridlockThreshold: 8 }));
    expect((await localStorageDAL.portfolio.get())?.settings).toMatchObject({ portfolioRevenue: 1, gridlockThreshold: 2 });

    window.localStorage.setItem(STORAGE_KEYS.portfolio, JSON.stringify(demo.portfolio));
    window.localStorage.setItem(LEGACY_KEY, '{"runs":1}');
    const settings = (await localStorageDAL.portfolio.get())?.settings;
    expect(settings).not.toHaveProperty('portfolioRevenue');
    expect(settings).not.toHaveProperty('gridlockThreshold');
    expect(getStorageFailures()).toEqual([]);
  });
});
