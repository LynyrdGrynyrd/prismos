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
import type { StateCreator } from 'zustand';
import { PortfolioSettingsSchema } from '@/types/prism-portfolio';
import type { PortfolioSettings, StrategicBucket, PsModelConfig } from '@/types/prism-portfolio';
import { DEFAULT_PS_MODEL } from '@/data/constants';
import type { AppStore } from './index';

// ---------------------------------------------------------------------------
// localStorage key
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'prismos-portfolio-settings';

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

function saveToStorage(settings: PortfolioSettings): void {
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
  /** Load portfolio settings from localStorage (or use defaults). */
  loadPortfolioSettings: () => void;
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

export const createPrismPortfolioSlice: StateCreator<AppStore, [], [], PrismPortfolioSlice> = (set) => ({
  portfolioSettings: DEFAULT_SETTINGS,

  loadPortfolioSettings: () => {
    const settings = loadFromStorage();
    set({ portfolioSettings: settings });
  },

  updateBucketTargets: (buckets) => {
    set(
      produce((state: PrismPortfolioSlice) => {
        state.portfolioSettings.strategicBuckets = buckets;
        saveToStorage(state.portfolioSettings);
      }),
    );
  },

  updateDiscountRate: (rate) => {
    set(
      produce((state: PrismPortfolioSlice) => {
        state.portfolioSettings.defaultDiscountRate = rate;
        saveToStorage(state.portfolioSettings);
      }),
    );
  },

  updatePsModel: (config) => {
    set(
      produce((state: PrismPortfolioSlice) => {
        state.portfolioSettings.psModel = config;
        saveToStorage(state.portfolioSettings);
      }),
    );
  },

  updateNpviLookbackYears: (years) => {
    set(
      produce((state: PrismPortfolioSlice) => {
        state.portfolioSettings.npviLookbackYears = years;
        saveToStorage(state.portfolioSettings);
      }),
    );
  },
});
