/**
 * PrismOS Prism Portfolio Slice — portfolio-level settings for the PrismOS data model.
 *
 * Settings are stored on the portfolio record and saved through the DAL, revenue and the
 * gridlock threshold with the rest, so every browser on a shared portfolio reads the same (D-20).
 */

import { produce } from 'immer';
import type { StateCreator } from 'zustand';
import { DEFAULT_PORTFOLIO_SETTINGS, makeEmptyPortfolio } from '@/modules/portfolio/model/prism-portfolio';
import type { Portfolio, PortfolioSettings } from '@/modules/portfolio/model/prism-portfolio';
import type { StrategicBucket } from '@/modules/strategy/model';
import type { PsModelConfig } from '@/modules/prism/model';
import { rederivePrismResults } from '@/modules/prism/model';
import type { AppStore } from '@/composition/store/index';
import { persist } from '@/modules/projects/state';

// ---------------------------------------------------------------------------
// Slice interface
// ---------------------------------------------------------------------------

export interface PrismPortfolioSlice {
  /**
   * Portfolio-level settings for PrismOS (discount rate, Ps model, strategic buckets, revenue and
   * the gridlock threshold, read through `portfolioAnalytics`). `loadPrismData` loads them from the
   * portfolio record it reads.
   */
  portfolioSettings: PortfolioSettings;
  /** Set portfolio revenue on the portfolio settings; resolves to whether the record was saved. */
  setPortfolioRevenue: (n: number) => Promise<boolean>;
  /** Set the gridlock threshold on the portfolio settings; resolves to whether the record was saved. */
  setGridlockThreshold: (n: number) => Promise<boolean>;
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
  /** Replace the must-meet and should-meet criteria each gate asks. Recorded reviews keep the ones they answered. */
  updateGateTemplates: (templates: PortfolioSettings['gateTemplates']) => Promise<boolean>;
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
    portfolioSettings: DEFAULT_PORTFOLIO_SETTINGS,

    setPortfolioRevenue: (n) =>
      saveSettings((settings) => {
        settings.portfolioRevenue = n;
      }),

    setGridlockThreshold: (n) =>
      saveSettings((settings) => {
        settings.gridlockThreshold = n;
      }),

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

    updateGateTemplates: (templates) =>
      saveSettings((settings) => {
        settings.gateTemplates = templates;
      }),
  };
};
