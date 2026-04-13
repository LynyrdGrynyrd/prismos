/**
 * PrismOS Prism Portfolio Slice — portfolio-level settings for the PrismOS data model.
 *
 * Persists to localStorage key `prismos-portfolio-settings` independently from the
 * legacy pic-innovationos portfolio config. This is the authoritative settings store
 * for all new PrismOS features (strategic buckets, Ps model, discount rate).
 *
 * Architecture note: this slice does NOT touch the repo abstraction.
 * Portfolio settings are purely local — no Turso equivalent (they are per-installation
 * configuration, not project data). Zod safeParse on every hydration.
 */

import { produce } from 'immer';
import { toast } from 'sonner';
import type { StateCreator } from 'zustand';
import { PortfolioSettingsSchema } from '@/types/prism-portfolio';
import type { PortfolioSettings, StrategicBucket, PsModelConfig } from '@/types/prism-portfolio';
import { DEFAULT_PS_MODEL } from '@/data/constants';
import { calculateRdMetrics } from '@/lib/rd-metrics';
import type { RdMetrics } from '@/types/rd-metrics';
import type { AppStore } from './index';
import { tryGetDAL, isDALInitialized, isDbModeEnabled } from './dal-provider';

// ---------------------------------------------------------------------------
// localStorage keys
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'prismos-portfolio-settings';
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
      shouldMeet: ['ECV positive', 'PRISM Ps ≥ 60%', 'Resource plan realistic'],
    },
    '3': {
      mustMeet: ['Development plan approved', 'Prototype meets spec', 'Launch plan defined'],
      shouldMeet: ['ECV above portfolio hurdle', 'PRISM Ps ≥ 65%', 'Key technical risk mitigated'],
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

function loadFromStorage(): PortfolioSettings {
  if (isDbModeEnabled()) return DEFAULT_SETTINGS;
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;

    const parsed = JSON.parse(raw);
    const result = PortfolioSettingsSchema.safeParse(parsed);

    if (result.success) {
      return result.data;
    }

    console.warn('[prism-portfolio-slice] Validation failed on hydration, using defaults.', result.error.issues);
    return DEFAULT_SETTINGS;
  } catch (error) {
    console.warn('[prism-portfolio-slice] Failed to read from localStorage, using defaults.', error);
    return DEFAULT_SETTINGS;
  }
}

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
      typeof (parsed as Record<string, unknown>).portfolioRevenue === 'number' &&
      typeof (parsed as Record<string, unknown>).gridlockThreshold === 'number'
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

function saveToStorage(settings: PortfolioSettings): void {
  if (isDbModeEnabled()) return;
  if (typeof window === 'undefined') return;

  const result = PortfolioSettingsSchema.safeParse(settings);
  if (!result.success) {
    console.error('[prism-portfolio-slice] Validation failed on write.', result.error.issues);
    return;
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(result.data));
  } catch (error) {
    console.error('[prism-portfolio-slice] Failed to write to localStorage.', error);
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
  /** Load portfolio settings from DAL (with localStorage fallback) or localStorage. */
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
   * Stored in portfolioSettings.psModel. Applied on next calculateAllPrism call.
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

export const createPrismPortfolioSlice: StateCreator<AppStore, [], [], PrismPortfolioSlice> = (set, get) => ({
  portfolioSettings: DEFAULT_SETTINGS,
  rdMetrics: null,
  portfolioRevenue: 0,
  gridlockThreshold: 10,

  loadPortfolioSettings: async () => {
    if (isDALInitialized()) {
      const dal = tryGetDAL();
      if (!dal) {
        throw new Error('[prism-portfolio-slice] DAL marked initialized but unavailable.');
      }

      try {
        const portfolio = await dal.portfolio.get();
        const analytics = loadAnalyticsFromStorage();
        if (portfolio) {
          set({ portfolioSettings: portfolio.settings, ...analytics });
        } else {
          set({ portfolioSettings: DEFAULT_SETTINGS, ...analytics });
        }
        return;
      } catch (err) {
        console.error('[prism-portfolio-slice] DAL load failed.', err);
        const analytics = loadAnalyticsFromStorage();
        set({ portfolioSettings: DEFAULT_SETTINGS, ...analytics });
        return;
      }
    }

    const settings = loadFromStorage();
    const analytics = loadAnalyticsFromStorage();
    set({ portfolioSettings: settings, ...analytics });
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
    const metrics = calculateRdMetrics(projects, state.portfolioRevenue, totalRdSpend);
    set({ rdMetrics: metrics });
  },

  updateBucketTargets: (buckets) => {
    set(
      produce((state: PrismPortfolioSlice) => {
        state.portfolioSettings.strategicBuckets = buckets;
        saveToStorage(state.portfolioSettings);
      }),
    );
    if (isDALInitialized()) {
      const currentPortfolio = get().prismPortfolio;
      if (currentPortfolio) {
        tryGetDAL()?.portfolio.upsert({
          ...currentPortfolio,
          settings: get().portfolioSettings,
          strategicBuckets: get().portfolioSettings.strategicBuckets,
          updatedAt: new Date().toISOString(),
        }).catch(toast.error);
      }
    }
  },

  updateDiscountRate: (rate) => {
    set(
      produce((state: PrismPortfolioSlice) => {
        state.portfolioSettings.defaultDiscountRate = rate;
        saveToStorage(state.portfolioSettings);
      }),
    );
    if (isDALInitialized()) {
      const currentPortfolio = get().prismPortfolio;
      if (currentPortfolio) {
        tryGetDAL()?.portfolio.upsert({
          ...currentPortfolio,
          settings: get().portfolioSettings,
          strategicBuckets: get().portfolioSettings.strategicBuckets,
          updatedAt: new Date().toISOString(),
        }).catch(toast.error);
      }
    }
  },

  updatePsModel: (config) => {
    set(
      produce((state: PrismPortfolioSlice) => {
        state.portfolioSettings.psModel = config;
        saveToStorage(state.portfolioSettings);
      }),
    );
    if (isDALInitialized()) {
      const currentPortfolio = get().prismPortfolio;
      if (currentPortfolio) {
        tryGetDAL()?.portfolio.upsert({
          ...currentPortfolio,
          settings: get().portfolioSettings,
          strategicBuckets: get().portfolioSettings.strategicBuckets,
          updatedAt: new Date().toISOString(),
        }).catch(toast.error);
      }
    }
  },

  updateNpviLookbackYears: (years) => {
    set(
      produce((state: PrismPortfolioSlice) => {
        state.portfolioSettings.npviLookbackYears = years;
        saveToStorage(state.portfolioSettings);
      }),
    );
    if (isDALInitialized()) {
      const currentPortfolio = get().prismPortfolio;
      if (currentPortfolio) {
        tryGetDAL()?.portfolio.upsert({
          ...currentPortfolio,
          settings: get().portfolioSettings,
          strategicBuckets: get().portfolioSettings.strategicBuckets,
          updatedAt: new Date().toISOString(),
        }).catch(toast.error);
      }
    }
  },
});
