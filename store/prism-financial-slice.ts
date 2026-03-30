/**
 * PrismOS Financial Slice — project financial data with auto-recalculation.
 *
 * Financial data is stored ON PrismProject.financials — this slice provides
 * mutation actions that write through to the `prismProjects` array and
 * immediately recalculate all derived ECV/PI/PI values via calculateAllFinancials().
 *
 * Gate-specific ECV: calculateAllFinancials() is called with the project's
 * gateNumber — never a hardcoded gate. See CLAUDE.md "Gate-Specific ECV: Always Check gateNumber".
 *
 * Architecture rule: all math is delegated to calculateAllFinancials() — no inline formulas here.
 *
 * CRITICAL: Pc ≠ Ps. Never pass prismCalculations.ps into probabilityCommercialSuccess.
 * The financials type has separate fields for both.
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
 * @see lib/financial-calculator.ts
 */

import { produce } from 'immer';
import type { StateCreator } from 'zustand';
import { calculateAllFinancials } from '@/lib/financial-calculator';
import { calculateFuzzyPayoff } from '@/lib/fuzzy-payoff';
import type { FuzzyPayoffInputs } from '@/types/fuzzy-payoff';
import { StoredMonteCarloSchema } from '@/types/monte-carlo';
import type { StoredMonteCarlo } from '@/types/monte-carlo';
import type { ProjectFinancials } from '@/types/prism-project';
import type { AppStore } from './index';
import { saveProjectsToStorage } from './prism-storage';
import { tryGetDAL } from './dal-provider';
import { toast } from 'sonner';

function dalWriteError(err: unknown): void {
  console.error('DAL write failed:', err);
  toast.error('Save failed — your changes may not persist.');
}

// ---------------------------------------------------------------------------
// Slice interface
// ---------------------------------------------------------------------------

export interface PrismFinancialSlice {
  /**
   * Update financial fields for a project and recalculate all derived values.
   *
   * Patch is merged into the existing ProjectFinancials. Then calculateAllFinancials
   * is called with the project's gateNumber to recompute PV, ECV, PI, etc.
   *
   * IMPORTANT: Do not include derived fields (pv, ecv, ecvTwoFactor, productivityIndex, etc.)
   * in the patch — they will be overwritten by the recalculation.
   */
  updateFinancials: (projectId: string, patch: Partial<ProjectFinancials>) => void;

  /**
   * Append a cash flow entry to a PrismOS project's financials and recalculate.
   * Year 0 = launch year.
   *
   * Note: named `addProjectCashFlow` to avoid conflict with the legacy PrismSlice `addCashFlow`.
   */
  addProjectCashFlow: (projectId: string, cashFlow: { year: number; amount: number }) => void;

  /**
   * Remove a cash flow by year from a PrismOS project's financials and recalculate.
   * If multiple entries exist for the same year, all matching entries are removed.
   *
   * Note: named `removeProjectCashFlow` to avoid conflict with the legacy PrismSlice `removeCashFlow`.
   */
  removeProjectCashFlow: (projectId: string, year: number) => void;

  /**
   * Replace the full cashFlows array for a project and recalculate.
   * Used for bulk updates (e.g., importing from CSV or pasting a table).
   */
  setCashFlows: (projectId: string, cashFlows: { year: number; amount: number }[]) => void;

  /**
   * Compute and store Fuzzy Pay-Off results on a project's financials.
   * Calls calculateFuzzyPayoff() and caches ROV, positiveAreaFraction, possibilisticMean.
   * Then recalculates all derived financials.
   * @see Collan, M., Fullér, R., Mezei, J. (2009). "A Fuzzy Pay-Off Method for Real Option Valuation."
   */
  updateFuzzyPayoff: (projectId: string, inputs: FuzzyPayoffInputs) => void;

  /** Remove stored Fuzzy Pay-Off data from a project. */
  clearFuzzyPayoff: (projectId: string) => void;

  /**
   * Store Monte Carlo simulation summary on a project's financials.
   * Only summary stats are stored (no raw samples).
   */
  updateMonteCarlo: (projectId: string, stored: StoredMonteCarlo) => void;

  /** Remove stored Monte Carlo data from a project. */
  clearMonteCarlo: (projectId: string) => void;
}

// ---------------------------------------------------------------------------
// Slice creator
// ---------------------------------------------------------------------------

export const createPrismFinancialSlice: StateCreator<AppStore, [], [], PrismFinancialSlice> = (set) => ({

  updateFinancials: (projectId, patch) => {
    let updated: import('@/types/prism-project').PrismProject | undefined;
    set(
      produce((state: AppStore) => {
        const project = state.prismProjects.find((p) => p.id === projectId);
        if (!project) {
          console.error(`[prism-financial-slice] updateFinancials: project ${projectId} not found`);
          return;
        }

        // Merge the patch, then recalculate all derived fields
        const merged: ProjectFinancials = { ...project.financials, ...patch };
        project.financials = calculateAllFinancials(merged, project.gateNumber);
        project.updatedAt = new Date().toISOString();
        updated = project;
        saveProjectsToStorage(state.prismProjects);
      }),
    );
    if (updated) tryGetDAL()?.projects.update(projectId, updated).catch(dalWriteError);
  },

  addProjectCashFlow: (projectId, cashFlow) => {
    let updated: import('@/types/prism-project').PrismProject | undefined;
    set(
      produce((state: AppStore) => {
        const project = state.prismProjects.find((p) => p.id === projectId);
        if (!project) {
          console.error(`[prism-financial-slice] addCashFlow: project ${projectId} not found`);
          return;
        }

        project.financials.cashFlows.push(cashFlow);
        project.financials = calculateAllFinancials(project.financials, project.gateNumber);
        project.updatedAt = new Date().toISOString();
        updated = project;
        saveProjectsToStorage(state.prismProjects);
      }),
    );
    if (updated) tryGetDAL()?.projects.update(projectId, updated).catch(dalWriteError);
  },

  removeProjectCashFlow: (projectId, year) => {
    let updated: import('@/types/prism-project').PrismProject | undefined;
    set(
      produce((state: AppStore) => {
        const project = state.prismProjects.find((p) => p.id === projectId);
        if (!project) {
          console.error(`[prism-financial-slice] removeCashFlow: project ${projectId} not found`);
          return;
        }

        project.financials.cashFlows = project.financials.cashFlows.filter(
          (cf) => cf.year !== year,
        );
        project.financials = calculateAllFinancials(project.financials, project.gateNumber);
        project.updatedAt = new Date().toISOString();
        updated = project;
        saveProjectsToStorage(state.prismProjects);
      }),
    );
    if (updated) tryGetDAL()?.projects.update(projectId, updated).catch(dalWriteError);
  },

  setCashFlows: (projectId, cashFlows) => {
    let updated: import('@/types/prism-project').PrismProject | undefined;
    set(
      produce((state: AppStore) => {
        const project = state.prismProjects.find((p) => p.id === projectId);
        if (!project) {
          console.error(`[prism-financial-slice] setCashFlows: project ${projectId} not found`);
          return;
        }

        project.financials.cashFlows = cashFlows;
        project.financials = calculateAllFinancials(project.financials, project.gateNumber);
        project.updatedAt = new Date().toISOString();
        updated = project;
        saveProjectsToStorage(state.prismProjects);
      }),
    );
    if (updated) tryGetDAL()?.projects.update(projectId, updated).catch(dalWriteError);
  },

  updateFuzzyPayoff: (projectId, inputs) => {
    let updated: import('@/types/prism-project').PrismProject | undefined;
    set(
      produce((state: AppStore) => {
        const project = state.prismProjects.find((p) => p.id === projectId);
        if (!project) {
          console.error(`[prism-financial-slice] updateFuzzyPayoff: project ${projectId} not found`);
          return;
        }

        const result = calculateFuzzyPayoff(inputs);
        project.financials.fuzzyPayoff = {
          npvPessimistic: inputs.npvPessimistic,
          npvMostLikely: inputs.npvMostLikely,
          npvOptimistic: inputs.npvOptimistic,
          computedAt: new Date().toISOString(),
          rov: result.rov,
          positiveAreaFraction: result.positiveAreaFraction,
          possibilisticMean: result.possibilisticMean,
        };
        project.financials = calculateAllFinancials(project.financials, project.gateNumber);
        project.updatedAt = new Date().toISOString();
        updated = project;
        saveProjectsToStorage(state.prismProjects);
      }),
    );
    if (updated) tryGetDAL()?.projects.update(projectId, updated).catch(dalWriteError);
  },

  clearFuzzyPayoff: (projectId) => {
    let updated: import('@/types/prism-project').PrismProject | undefined;
    set(
      produce((state: AppStore) => {
        const project = state.prismProjects.find((p) => p.id === projectId);
        if (!project) return;

        project.financials.fuzzyPayoff = undefined;
        project.financials = calculateAllFinancials(project.financials, project.gateNumber);
        project.updatedAt = new Date().toISOString();
        updated = project;
        saveProjectsToStorage(state.prismProjects);
      }),
    );
    if (updated) tryGetDAL()?.projects.update(projectId, updated).catch(dalWriteError);
  },

  updateMonteCarlo: (projectId, stored) => {
    const parseResult = StoredMonteCarloSchema.safeParse(stored);
    if (!parseResult.success) {
      console.error('[prism-financial-slice] updateMonteCarlo: invalid StoredMonteCarlo payload, ignoring.', parseResult.error.issues);
      return;
    }
    let updated: import('@/types/prism-project').PrismProject | undefined;
    set(
      produce((state: AppStore) => {
        const project = state.prismProjects.find((p) => p.id === projectId);
        if (!project) {
          console.error(`[prism-financial-slice] updateMonteCarlo: project ${projectId} not found`);
          return;
        }

        project.financials.monteCarlo = parseResult.data;
        project.financials = calculateAllFinancials(project.financials, project.gateNumber);
        project.updatedAt = new Date().toISOString();
        updated = project;
        saveProjectsToStorage(state.prismProjects);
      }),
    );
    if (updated) tryGetDAL()?.projects.update(projectId, updated).catch(dalWriteError);
  },

  clearMonteCarlo: (projectId) => {
    let updated: import('@/types/prism-project').PrismProject | undefined;
    set(
      produce((state: AppStore) => {
        const project = state.prismProjects.find((p) => p.id === projectId);
        if (!project) return;

        project.financials.monteCarlo = undefined;
        project.financials = calculateAllFinancials(project.financials, project.gateNumber);
        project.updatedAt = new Date().toISOString();
        updated = project;
        saveProjectsToStorage(state.prismProjects);
      }),
    );
    if (updated) tryGetDAL()?.projects.update(projectId, updated).catch(dalWriteError);
  },
});
