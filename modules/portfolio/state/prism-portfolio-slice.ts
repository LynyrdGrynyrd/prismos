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
import { calculateRdMetrics } from '@/modules/portfolio/model/rd-metrics';
import type { RdMetrics } from '@/modules/portfolio/model/rd-metrics-schema';
import type { AppStore } from '@/composition/store/index';
import { getDAL } from '@/composition/store/dal-provider';
import { persist } from '@/modules/projects/state';
import { todayIso } from '@/shared/lib/format-utils';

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
      color: '#2563EB', // blue-600 — WCAG AA on white
    },
    {
      id: 'bucket-adjacent',
      name: 'Adjacent',
      targetAllocationPercent: 30,
      color: '#D97706', // amber-600 — WCAG AA on white
    },
    {
      id: 'bucket-transformational',
      name: 'Transformational',
      targetAllocationPercent: 40,
      color: '#7C3AED', // violet-600 — WCAG AA on white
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

function loadAnalyticsFromStorage(): AnalyticsState {
  if (typeof window === 'undefined') return { portfolioRevenue: 0, gridlockThreshold: 10 };
  try {
    const raw = window.localStorage.getItem(ANALYTICS_KEY);
    if (!raw) return { portfolioRevenue: 0, gridlockThreshold: 10 };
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
    return { portfolioRevenue: 0, gridlockThreshold: 10 };
  } catch {
    return { portfolioRevenue: 0, gridlockThreshold: 10 };
  }
}

function saveAnalyticsToStorage(state: AnalyticsState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ANALYTICS_KEY, JSON.stringify(state));
  } catch (error) {
    console.error('[prism-portfolio-slice] Failed to write analytics to localStorage.', error);
  }
}

// ---------------------------------------------------------------------------
// Slice interface
// ---------------------------------------------------------------------------

export interface PrismPortfolioSlice {
  /** Portfolio-level settings for PrismOS (discount rate, Ps model, strategic buckets). */
  portfolioSettings: PortfolioSettings;
  /** Cached R&D metrics result; null until recomputeRdMetrics() is called. */
  rdMetrics: RdMetrics | null;
  /** Total portfolio revenue in $; used for R&D intensity metric. */
  portfolioRevenue: number;
  /** Gridlock threshold: max active projects before gridlock warning. */
  gridlockThreshold: number;
  /** Load portfolio settings from the portfolio record through the DAL. */
  loadPortfolioSettings: () => Promise<void>;
  /** Set portfolio revenue and persist to localStorage. */
  setPortfolioRevenue: (n: number) => void;
  /** Set gridlock threshold and persist to localStorage. */
  setGridlockThreshold: (n: number) => void;
  /** Recompute R&D metrics from current prismProjects + portfolioRevenue state. */
  recomputeRdMetrics: () => void;
  /**
   * Replace the full set of strategic bucket targets.
   * The `buckets` array replaces `portfolioSettings.strategicBuckets` entirely.
   */
  updateBucketTargets: (buckets: StrategicBucket[]) => void;
  /**
   * Update the default discount rate (decimal, e.g. 0.05 = 5%).
   * Used when initializing new projects' `ProjectFinancials.discountRate`.
   */
  updateDiscountRate: (rate: number) => void;
  /**
   * Update the Ps conversion model config.
   * Stored in portfolioSettings.psModel; every PRISM result in the store is re-derived with it.
   */
  updatePsModel: (config: PsModelConfig) => void;
  /**
   * Update the NPVI lookback period in years (1-20).
   * Stored in portfolioSettings.npviLookbackYears.
   */
  updateNpviLookbackYears: (years: number) => void;
}

// ---------------------------------------------------------------------------
// Slice creator
// ---------------------------------------------------------------------------

export const createPrismPortfolioSlice: StateCreator<AppStore, [], [], PrismPortfolioSlice> = (set, get) => {
  /** Apply a settings change, mirror it onto the portfolio record, and save that record. */
  function saveSettings(mutate: (settings: PortfolioSettings) => void): void {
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
    persist((dal) => dal.portfolio.upsert(portfolio));
  }

  return {
    portfolioSettings: DEFAULT_SETTINGS,
    rdMetrics: null,
    portfolioRevenue: 0,
    gridlockThreshold: 10,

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
      set(
        produce((state: PrismPortfolioSlice) => {
          state.portfolioRevenue = n;
          saveAnalyticsToStorage({ portfolioRevenue: n, gridlockThreshold: state.gridlockThreshold });
        }),
      );
    },

    setGridlockThreshold: (n) => {
      set(
        produce((state: PrismPortfolioSlice) => {
          state.gridlockThreshold = n;
          saveAnalyticsToStorage({ portfolioRevenue: state.portfolioRevenue, gridlockThreshold: n });
        }),
      );
    },

    recomputeRdMetrics: () => {
      const state = get();
      const projects = state.prismProjects;
      const totalRdSpend = projects.reduce(
        (acc, p) => {
          const actual = p.financials.actualCostByStage;
          if (actual == null) return acc;
          return acc + Object.values(actual).reduce((s, v) => s + v, 0);
        },
        0,
      );
      const metrics = calculateRdMetrics(projects, state.portfolioRevenue, totalRdSpend, state.gateReviews, todayIso());
      set({ rdMetrics: metrics });
    },

    updateBucketTargets: (buckets) => {
      saveSettings((settings) => {
        settings.strategicBuckets = buckets;
      });
    },

    updateDiscountRate: (rate) => {
      saveSettings((settings) => {
        settings.defaultDiscountRate = rate;
      });
    },

    updatePsModel: (config) => {
      saveSettings((settings) => {
        settings.psModel = config;
      });
      // Stored Ps came from the old model; the next edit of each project saves the new results.
      set({ prismProjects: rederivePrismResults(get().prismProjects, config) });
    },

    updateNpviLookbackYears: (years) => {
      saveSettings((settings) => {
        settings.npviLookbackYears = years;
      });
    },
  };
};
