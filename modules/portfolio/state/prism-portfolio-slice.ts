/**
 * PrismOS Prism Portfolio Slice — portfolio-level settings for the PrismOS data model.
 *
 * Settings are stored on the portfolio record and saved through the DAL.
 * Revenue and gridlock threshold are per-browser analytics inputs kept in
 * localStorage under `prismos-portfolio-analytics`.
 */

import { produce } from 'immer';
import type { StateCreator } from 'zustand';
import { makeEmptyPortfolio } from '@/modules/portfolio/model/prism-portfolio';
import type { Portfolio, PortfolioSettings } from '@/modules/portfolio/model/prism-portfolio';
import type { StrategicBucket } from '@/modules/strategy/model';
import type { PsModelConfig } from '@/modules/prism/model';
import { DEFAULT_PS_MODEL, rederivePrismResults } from '@/modules/prism/model';
import type { AppStore } from '@/composition/store/index';
import { getDAL } from '@/composition/store/dal-provider';
import { persist } from '@/modules/projects/state';

// ---------------------------------------------------------------------------
// localStorage keys
// ---------------------------------------------------------------------------

const ANALYTICS_KEY = 'prismos-portfolio-analytics';

// ---------------------------------------------------------------------------
// Default settings
// ---------------------------------------------------------------------------

const DEFAULT_SETTINGS: PortfolioSettings = {
  defaultDiscountRate: 0.05,
  npviLookbackYears: 5,
  psModel: DEFAULT_PS_MODEL,
  strategicBuckets: [
    {
      id: 'bucket-incremental',
      name: 'Incremental',
      targetAllocationPercent: 30,
    },
    {
      id: 'bucket-adjacent',
      name: 'Adjacent',
      targetAllocationPercent: 30,
    },
    {
      id: 'bucket-transformational',
      name: 'Transformational',
      targetAllocationPercent: 40,
    },
  ],
  gateTemplates: {
    '1': {
      mustMeet: ['Strategic alignment confirmed', 'No regulatory barriers identified'],
      shouldMeet: ['Market size adequate', 'Technical feasibility plausible', 'Team available'],
    },
    '2': {
      mustMeet: [
        'Business case completed',
        'VoC research conducted (≥10 customers)',
        'IP freedom-to-operate confirmed',
      ],
      shouldMeet: ['ECV positive', 'PRISM score ≥ 65', 'Resource plan realistic'],
    },
    '3': {
      mustMeet: ['Development plan approved', 'Prototype meets spec', 'Launch plan defined'],
      shouldMeet: ['ECV above portfolio hurdle', 'PRISM score ≥ 65', 'Key technical risk mitigated'],
    },
    '4': {
      mustMeet: [
        'Beta testing complete',
        'Manufacturing process validated',
        'Launch supply chain ready',
      ],
      shouldMeet: ['ECV exceeds hurdle rate', 'Customer satisfaction ≥8/10', 'Margin target met'],
    },
    '5': {
      mustMeet: [
        'Regulatory/compliance confirmed',
        'Launch supply chain secured',
        'Sales force trained',
      ],
      shouldMeet: ['Revenue forecast validated', 'Launch budget approved'],
    },
  },
};

// ---------------------------------------------------------------------------
// localStorage helpers
// ---------------------------------------------------------------------------

interface AnalyticsState {
  portfolioRevenue: number;
  gridlockThreshold: number;
}

/** No revenue entered yet, and the gridlock warning past 10 active projects. */
const DEFAULT_ANALYTICS: AnalyticsState = { portfolioRevenue: 0, gridlockThreshold: 10 };

function loadAnalyticsFromStorage(): AnalyticsState {
  if (typeof window === 'undefined') return DEFAULT_ANALYTICS;
  try {
    const raw = window.localStorage.getItem(ANALYTICS_KEY);
    if (!raw) return DEFAULT_ANALYTICS;
    const parsed = JSON.parse(raw) as unknown;
    if (
      parsed !== null &&
      typeof parsed === 'object' &&
      'portfolioRevenue' in parsed &&
      'gridlockThreshold' in parsed &&
      typeof parsed.portfolioRevenue === 'number' &&
      typeof parsed.gridlockThreshold === 'number'
    ) {
      return parsed as AnalyticsState;
    }
    return DEFAULT_ANALYTICS;
  } catch {
    return DEFAULT_ANALYTICS;
  }
}

/** Whether the write was stored. */
function saveAnalyticsToStorage(state: AnalyticsState): boolean {
  if (typeof window === 'undefined') return true;
  try {
    window.localStorage.setItem(ANALYTICS_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    console.error('[prism-portfolio-slice] Failed to write analytics to localStorage.', error);
    return false;
  }
}

// ---------------------------------------------------------------------------
// Slice interface
// ---------------------------------------------------------------------------

export interface PrismPortfolioSlice {
  /** Portfolio-level settings for PrismOS (discount rate, Ps model, strategic buckets). */
  portfolioSettings: PortfolioSettings;
  /** Total portfolio revenue in $; used for R&D intensity metric. */
  portfolioRevenue: number;
  /** Gridlock threshold: max active projects before gridlock warning. */
  gridlockThreshold: number;
  /** Load portfolio settings from the portfolio record through the DAL. */
  loadPortfolioSettings: () => Promise<void>;
  /** Set portfolio revenue and persist to localStorage. Returns whether it was stored. */
  setPortfolioRevenue: (n: number) => boolean;
  /** Set gridlock threshold and persist to localStorage. Returns whether it was stored. */
  setGridlockThreshold: (n: number) => boolean;
  /**
   * Replace the full set of strategic bucket targets.
   * The `buckets` array replaces `portfolioSettings.strategicBuckets` entirely.
   * Each settings update resolves to whether the portfolio record was saved; a failed save is
   * already reported (`persist`), so a caller only holds back its success message.
   */
  updateBucketTargets: (buckets: StrategicBucket[]) => Promise<boolean>;
  /**
   * Update the default discount rate (decimal, e.g. 0.05 = 5%).
   * Used when initializing new projects' `ProjectFinancials.discountRate`.
   */
  updateDiscountRate: (rate: number) => Promise<boolean>;
  /**
   * Update the Ps conversion model config.
   * Stored in portfolioSettings.psModel; every PRISM result in the store is re-derived with it.
   */
  updatePsModel: (config: PsModelConfig) => Promise<boolean>;
  /**
   * Update the NPVI lookback period in years (1-20).
   * Stored in portfolioSettings.npviLookbackYears.
   */
  updateNpviLookbackYears: (years: number) => Promise<boolean>;
}

// ---------------------------------------------------------------------------
// Slice creator
// ---------------------------------------------------------------------------

export const createPrismPortfolioSlice: StateCreator<AppStore, [], [], PrismPortfolioSlice> = (set, get) => {
  /** Apply a settings change, mirror it onto the portfolio record, and save that record. */
  function saveSettings(mutate: (settings: PortfolioSettings) => void): Promise<boolean> {
    set(
      produce((state: PrismPortfolioSlice) => {
        mutate(state.portfolioSettings);
      }),
    );
    const { portfolioSettings, prismPortfolio } = get();
    const portfolio: Portfolio = {
      ...(prismPortfolio ?? makeEmptyPortfolio(portfolioSettings)),
      settings: portfolioSettings,
      strategicBuckets: portfolioSettings.strategicBuckets,
      updatedAt: new Date().toISOString(),
    };
    set({ prismPortfolio: portfolio });
    // No DAL (unit tests): nothing to save, nothing failed.
    let saved = Promise.resolve(true);
    persist((dal) => {
      const write = dal.portfolio.upsert(portfolio);
      saved = write.then(
        () => true,
        () => false,
      );
      return write;
    });
    return saved;
  }

  return {
    portfolioSettings: DEFAULT_SETTINGS,
    ...DEFAULT_ANALYTICS,

    loadPortfolioSettings: async () => {
      const analytics = loadAnalyticsFromStorage();
      try {
        const portfolio = await getDAL().portfolio.get();
        set({ portfolioSettings: portfolio?.settings ?? DEFAULT_SETTINGS, ...analytics });
      } catch (err) {
        console.error('[prism-portfolio-slice] DAL load failed.', err);
        set({ portfolioSettings: DEFAULT_SETTINGS, ...analytics });
      }
    },

    setPortfolioRevenue: (n) => {
      set({ portfolioRevenue: n });
      return saveAnalyticsToStorage({ portfolioRevenue: n, gridlockThreshold: get().gridlockThreshold });
    },

    setGridlockThreshold: (n) => {
      set({ gridlockThreshold: n });
      return saveAnalyticsToStorage({ portfolioRevenue: get().portfolioRevenue, gridlockThreshold: n });
    },

    updateBucketTargets: (buckets) =>
      saveSettings((settings) => {
        settings.strategicBuckets = buckets;
      }),

    updateDiscountRate: (rate) =>
      saveSettings((settings) => {
        settings.defaultDiscountRate = rate;
      }),

    updatePsModel: (config) => {
      const saved = saveSettings((settings) => {
        settings.psModel = config;
      });
      // Stored Ps came from the old model; the next edit of each project saves the new results.
      set({ prismProjects: rederivePrismResults(get().prismProjects, config) });
      return saved;
    },

    updateNpviLookbackYears: (years) =>
      saveSettings((settings) => {
        settings.npviLookbackYears = years;
      }),
  };
};
