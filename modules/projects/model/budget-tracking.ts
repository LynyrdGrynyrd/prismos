/** A project's planned and actual spend, summed over its stages; computed, never stored. */
export interface BudgetVarianceSummary {
  projectId: string;
  totalPlanned: number | null;
  totalActual: number | null;
  varianceAbsolute: number | null;
  variancePercent: number | null;
  status: 'on-budget' | 'over-budget' | 'under-budget' | 'no-data';
}
