/**
 * Pippin Prism Portfolio Slice — portfolio-level settings for the Pippin data model.
 *
 * Settings are stored on the portfolio record and saved through the DAL, revenue and the
 * gridlock threshold with the rest, so every browser on a shared portfolio reads the same.
 */

import { allows } from '@/platform/auth/permissions';
import { CapacityPlanSchema, type CapacityPlan } from '@/modules/portfolio/model/capacity';
import { isActiveProject } from '@/modules/projects/model';
import { newId } from '@/shared/lib/new-id';
import { changesBetween } from '@/shared/lib/patch';
import { tryGetDAL } from '@/composition/store/dal-provider';
import type { PortfolioSnapshot, SnapshotChange } from '@/modules/portfolio/model/snapshot-schema';
import { capturePortfolio, snapshotSummary } from '@/modules/portfolio/model/portfolio-snapshot';
import { produce } from 'immer';
import { toast } from 'sonner';
import type { StateCreator } from 'zustand';
import { DEFAULT_PORTFOLIO_SETTINGS, PORTFOLIO_NAME_MAX, makeEmptyPortfolio } from '@/modules/portfolio/model/prism-portfolio';
import type { IndustryPreset, PortfolioView, PortfolioSettings } from '@/modules/portfolio/model/prism-portfolio';
import type { StrategicBucket } from '@/modules/strategy/model';
import { rederivePrismResults } from '@/modules/prism/model';
import type { AppStore } from '@/composition/store/index';
import { loadShared, recordWriter } from '@/composition/store/shared-records';

// ---------------------------------------------------------------------------
// Slice interface
// ---------------------------------------------------------------------------

export interface PrismPortfolioSlice {
  /** The portfolio record; null until one is stored. */
  prismPortfolio: PortfolioView | null;
  /**
   * Portfolio-level settings for Pippin (discount rate, Ps model, strategic buckets, revenue and
   * the gridlock threshold, read through `portfolioAnalytics`). `loadPrismData` loads them from the
   * portfolio record it reads.
   */
  portfolioSettings: PortfolioSettings;
  /** Load the portfolio record and its settings through the DAL; `loadPrismData` calls it. */
  loadPortfolio: () => Promise<void>;
  readSnapshot: (id: string) => Promise<PortfolioSnapshot | null>;
  saveSnapshot: (label: string) => Promise<boolean>;
  removeSnapshot: (id: string) => Promise<boolean>;
  /** Update the portfolio's display name on the portfolio record; resolves to whether it was saved. */
  updatePortfolioName: (name: string) => Promise<boolean>;
  /** Update the portfolio industry preset controlling polymer-specific UI; resolves to whether it was saved. */
  updateIndustryPreset: (preset: IndustryPreset) => Promise<boolean>;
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
   * Update the NPVI lookback period in years (1-20).
   * Stored in portfolioSettings.npviLookbackYears.
   */
  updateNpviLookbackYears: (years: number) => Promise<boolean>;
  /** Replace the must-meet and should-meet criteria each gate asks. Recorded reviews keep the ones they answered. */
  updateGateTemplates: (templates: PortfolioSettings['gateTemplates']) => Promise<boolean>;
  saveCapacityPlan: (plan: CapacityPlan, basedOn: PortfolioView | null) => Promise<boolean>;
}

// ---------------------------------------------------------------------------
// Slice creator
// ---------------------------------------------------------------------------

export const createPrismPortfolioSlice: StateCreator<AppStore, [], [], PrismPortfolioSlice> = (set, get) => {
  const show = (portfolio: PortfolioView | null) => ({ prismPortfolio: portfolio, portfolioSettings: portfolio?.settings ?? DEFAULT_PORTFOLIO_SETTINGS });
  const portfolios = recordWriter<PortfolioView>({
    name: () => 'the portfolio settings',
    putBack: (_id, stored) => set(show(stored ?? null)),
    reload: async () => {
      await get().loadPortfolio();
      // Their settings may hold another Ps model.
      set({ prismProjects: rederivePrismResults(get().prismProjects, get().portfolioSettings.psModel) });
    },
  });

  async function writeHistory(change: { label: string } | { id: string }) {
    const { prismPortfolio, portfolioSettings, prismProjects, viewerRole, loadFailures, isHydrated } = get();
    if (!isHydrated || !allows(viewerRole, 'edit:portfolio-config') || loadFailures.includes('portfolio') || loadFailures.includes('projects')) return false;
    const portfolio: PortfolioView = prismPortfolio ?? makeEmptyPortfolio(portfolioSettings);
    if ('label' in change && (!change.label.trim() || change.label.trim().length > 100)) return false;
    const updatedAt = new Date().toISOString();
    const delta: SnapshotChange = 'label' in change
      ? { add: capturePortfolio(prismProjects, change.label, newId(), updatedAt) }
      : { remove: change.id };
    const history = portfolio.snapshotIndex ?? portfolio.snapshots ?? [];
    if ('remove' in delta && !history.some((entry) => entry.id === delta.remove)) return false;

    const next = { ...portfolio, updatedAt };
    if (tryGetDAL()?.portfolio.changeHistory) {
      const index = portfolio.snapshotIndex ?? (portfolio.snapshots ?? []).map(snapshotSummary);
      next.snapshotIndex = 'add' in delta ? [...index, snapshotSummary(delta.add)] : index.filter((s) => s.id !== delta.remove);
      delete next.snapshots;
    } else {
      const captures = portfolio.snapshots ?? [];
      next.snapshots = 'add' in delta ? [...captures, delta.add] : captures.filter((s) => s.id !== delta.remove);
    }
    set({ prismPortfolio: next });
    return portfolios.save(next, (dal) => dal.portfolio.changeHistory
      ? dal.portfolio.changeHistory(next, delta)
      : dal.portfolio.upsert(next));
  }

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
    const portfolio: PortfolioView = {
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
    readSnapshot: async (id) => tryGetDAL()?.portfolio.snapshot?.(id) ?? null,
    saveSnapshot: (label) => writeHistory({ label }),
    removeSnapshot: (id) => writeHistory({ id }),
    portfolioSettings: DEFAULT_PORTFOLIO_SETTINGS,

    loadPortfolio: () =>
      loadShared(set, 'portfolio', (dal) => dal.portfolio.overview?.() ?? dal.portfolio.get(), (portfolio) => {
        portfolios.remember(portfolio ? [portfolio] : []);
        return show(portfolio);
      }),

    updatePortfolioName: async (name) => {
      if (get().loadFailures.includes('portfolio')) {
        toast.error('The portfolio settings could not be loaded, so they cannot be saved. Try again first.');
        return false;
      }
      const trimmed = name.trim();
      if (!trimmed || trimmed.length > PORTFOLIO_NAME_MAX) return false;
      const { prismPortfolio, portfolioSettings } = get();
      const next: PortfolioView = {
        ...(prismPortfolio ?? makeEmptyPortfolio(portfolioSettings)),
        name: trimmed,
        updatedAt: new Date().toISOString(),
      };
      set({ prismPortfolio: next });
      return portfolios.save(next, (dal) => dal.portfolio.upsert(next));
    },

    updateIndustryPreset: (preset) =>
      saveSettings((settings) => {
        settings.industryPreset = preset;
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

    updateNpviLookbackYears: (years) =>
      saveSettings((settings) => {
        settings.npviLookbackYears = years;
      }),

    updateGateTemplates: (templates) =>
      saveSettings((settings) => {
        settings.gateTemplates = templates;
      }),

    saveCapacityPlan: async (plan, basedOn) => {
      const { viewerRole, prismPortfolio, prismProjects, loadFailures, isHydrated } = get();
      if (!isHydrated || !allows(viewerRole, 'edit:portfolio-config') || loadFailures.includes('projects') ||
        loadFailures.includes('portfolio') || prismPortfolio !== basedOn) return false;
      const result = CapacityPlanSchema.safeParse(plan);
      if (!result.success) return false;
      // Released work may stay on the plan, but a new booking needs an open project.
      const open = new Set(prismProjects.filter(isActiveProject).map((project) => project.id));
      const previous = new Map(basedOn?.settings.capacityPlan?.assignments.map((work) => [work.id, work]));
      for (const work of result.data.assignments) {
        if (open.has(work.projectId)) continue;
        const before = previous.get(work.id);
        if (!before || Object.keys(changesBetween(before, work)).length > 0) return false;
      }
      return saveSettings((settings) => {
        settings.capacityPlan = result.data;
      });
    },
  };
};
