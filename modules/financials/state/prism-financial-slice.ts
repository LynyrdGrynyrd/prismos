/**
 * PrismOS Financial Slice — edits to a project's financial inputs.
 *
 * Financial data is stored ON PrismProject.financials. Every action goes through
 * `updateProject`, which re-derives PV, ECV and PI for the project's gate after
 * the edit (modules/projects/model/project-lifecycle.ts), so no action computes anything itself.
 *
 * CRITICAL: Pc ≠ Ps. Never pass prismCalculations.ps into probabilityCommercialSuccess.
 * The financials type has separate fields for both.
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
 * @see modules/financials/model/financial-calculator.ts
 */

import type { StateCreator } from 'zustand';
import { calculateFuzzyPayoff } from '@/modules/financials/model/fuzzy-payoff';
import type { FuzzyPayoffInputs } from '@/modules/financials/model/fuzzy-payoff-schema';
import { StoredMonteCarloSchema } from '@/modules/financials/model/monte-carlo-schema';
import type { StoredMonteCarlo } from '@/modules/financials/model/monte-carlo-schema';
import type { ProjectFinancials } from '@/modules/financials/model/project-financials';
import type { AppStore } from '@/composition/store/index';
import { updateProject } from '@/modules/projects/state';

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

  updateFinancials: (projectId, patch) =>
    updateProject(set, projectId, (project) => {
      Object.assign(project.financials, patch);
    }),

  addProjectCashFlow: (projectId, cashFlow) =>
    updateProject(set, projectId, (project) => {
      project.financials.cashFlows.push(cashFlow);
    }),

  removeProjectCashFlow: (projectId, year) =>
    updateProject(set, projectId, (project) => {
      project.financials.cashFlows = project.financials.cashFlows.filter((cf) => cf.year !== year);
    }),

  setCashFlows: (projectId, cashFlows) =>
    updateProject(set, projectId, (project) => {
      project.financials.cashFlows = cashFlows;
    }),

  updateFuzzyPayoff: (projectId, inputs) => {
    const result = calculateFuzzyPayoff(inputs);
    updateProject(set, projectId, (project) => {
      project.financials.fuzzyPayoff = {
        npvPessimistic: inputs.npvPessimistic,
        npvMostLikely: inputs.npvMostLikely,
        npvOptimistic: inputs.npvOptimistic,
        computedAt: new Date().toISOString(),
        rov: result.rov,
        positiveAreaFraction: result.positiveAreaFraction,
        possibilisticMean: result.possibilisticMean,
      };
    });
  },

  clearFuzzyPayoff: (projectId) =>
    updateProject(set, projectId, (project) => {
      project.financials.fuzzyPayoff = undefined;
    }),

  updateMonteCarlo: (projectId, stored) => {
    const parseResult = StoredMonteCarloSchema.safeParse(stored);
    if (!parseResult.success) {
      console.error('[prism-financial-slice] updateMonteCarlo: invalid StoredMonteCarlo payload, ignoring.', parseResult.error.issues);
      return;
    }
    updateProject(set, projectId, (project) => {
      project.financials.monteCarlo = parseResult.data;
    });
  },

  clearMonteCarlo: (projectId) =>
    updateProject(set, projectId, (project) => {
      project.financials.monteCarlo = undefined;
    }),
});
