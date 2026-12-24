/**
 * PrismOS Prism Portfolio Slice — portfolio-level settings for the PrismOS data model.
 *
 * Settings are stored on the portfolio record and saved through the DAL, revenue and the
 * gridlock threshold with the rest, so every browser on a shared portfolio reads the same.
 */

import { produce } from 'immer';
import { toast } from 'sonner';
import type { StateCreator } from 'zustand';
import { DEFAULT_PORTFOLIO_SETTINGS, makeEmptyPortfolio } from '@/modules/portfolio/model/prism-portfolio';
import type { Portfolio, PortfolioSettings } from '@/modules/portfolio/model/prism-portfolio';
import type { StrategicBucket } from '@/modules/strategy/model';
import type { PsModelConfig } from '@/modules/prism/model';
import { rederivePrismResults } from '@/modules/prism/model';
import type { AppStore } from '@/composition/store/index';
import { loadShared, recordWriter } from '@/composition/store/shared-records';

// ---------------------------------------------------------------------------
// Slice interface
// ---------------------------------------------------------------------------

export interface PrismPortfolioSlice {
  /** The portfolio record; null until one is stored. */
  prismPortfolio: Portfolio | null;
  /**
   * Portfolio-level settings for PrismOS (discount rate, Ps model, strategic buckets, revenue and
   * the gridlock threshold, read through `portfolioAnalytics`). `loadPrismData` loads them from the
   * portfolio record it reads.
   */
  portfolioSettings: PortfolioSettings;
  /** Load the portfolio record and its settings through the DAL; `loadPrismData` calls it. */
  loadPortfolio: () => Promise<void>;
  /** Set portfolio revenue on the portfolio settings; resolves to whether the record was saved. */
  setPortfolioRevenue: (n: number) => Promise<boolean>;
  /** Set the gridlock threshold on the portfolio settings; resolves to whether the record was saved. */
  setGridlockThreshold: (n: number) => Promise<boolean>;
  /**
   * Replace the full set of strategic bucket targets.
   * The `buckets` array replaces `portfolioSettings.strategicBuckets` entirely.
   * Each settings update resolves to whether the portfolio record was saved; a failed save is
   * already reported and taken back (`recordWriter`), so a caller only holds back its success message.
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
  const show = (portfolio: Portfolio | null) => ({ prismPortfolio: portfolio, portfolioSettings: portfolio?.settings ?? DEFAULT_PORTFOLIO_SETTINGS });
  const portfolios = recordWriter<Portfolio>({
    name: () => 'the portfolio settings',
    putBack: (_id, stored) => {
      // Stored Ps came from the stored model; a refused one must not stay in the results.
      const shown = show(stored ?? null);
      set({ ...shown, prismProjects: rederivePrismResults(get().prismProjects, shown.portfolioSettings.psModel) });
    },
    reload: () => get().loadPortfolio(),
  });

  /** Apply a settings change, mirror it onto the portfolio record, and save that record. */
  async function saveSettings(mutate: (settings: PortfolioSettings) => void): Promise<boolean> {
    if (get().loadFailures.includes('portfolio')) {
      // The settings on screen are not the stored ones, and the save writes them all.
      toast.error('The portfolio settings could not be loaded, so they cannot be saved. Try again first.');
      return false;
    }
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
    return portfolios.save(portfolio, (dal) => dal.portfolio.upsert(portfolio));
  }

  return {
    prismPortfolio: null,
    portfolioSettings: DEFAULT_PORTFOLIO_SETTINGS,

    loadPortfolio: () =>
      loadShared(set, 'portfolio', (dal) => dal.portfolio.get(), (portfolio) => {
        portfolios.remember(portfolio ? [portfolio] : []);
        return show(portfolio);
      }),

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
