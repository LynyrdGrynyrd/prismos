import type { StageGateStage } from './prism-project';

/** A project's planned and actual spend over the stages that can be compared; computed, never stored. */
export interface BudgetVarianceSummary {
  projectId: string;
  /** The stages both totals cover, in process order. */
  stages: StageGateStage[];
  totalPlanned: number | null;
  totalActual: number | null;
  varianceAbsolute: number | null;
  variancePercent: number | null;
  status: 'on-budget' | 'over-budget' | 'under-budget' | 'no-data';
}
