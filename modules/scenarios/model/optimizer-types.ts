/**
 * Portfolio-optimizer shared types.
 *
 * `OptimizationConstraint` is a discriminated union with one kind, the budget the compare card
 * sets. Each kind carries a `version` literal, so a new kind or shape is added without breaking
 * the parse. Bucket, gate-cap, either/or and prerequisite kinds were removed unused (2026-12-16).
 */

import * as z from '@/shared/lib/zod';

export const OptimizationConstraintSchema = z.discriminatedUnion('type', [
  z.object({
    version: z.literal(1),
    type: z.literal('budget'),
    /** Maximum total `resourcesRemaining` across selected projects. */
    max: z.number().nonnegative(),
  }),
]);

export type OptimizationConstraint = z.infer<typeof OptimizationConstraintSchema>;
export const OptimizationConstraintArraySchema = z.array(OptimizationConstraintSchema);

// ---------------------------------------------------------------------------
// Result types
// ---------------------------------------------------------------------------

export type MilpStatus = 'optimal' | 'no-projects' | 'infeasible' | 'timeout';

export interface MilpDiagnostics {
  /** Wall-clock runtime in milliseconds. */
  runtimeMs: number;
  /**
   * Optimality gap of the integer solution vs the LP relaxation upper bound.
   * Zero = LP relaxation was already integral. Larger = greedy could be much
   * worse than MILP. Reported in absolute value-units (not %), so callers can
   * normalize against `totalEcv` for display.
   */
  gapVsLpRelaxation: number | null;
}

export interface MilpResult {
  status: MilpStatus;
  /** Selected project IDs. Empty when status !== 'optimal'. */
  selectedProjectIds: string[];
  /** Sum of selected projects' ECV. 0 when no selection. */
  totalEcv: number;
  /** Sum of selected projects' resourcesRemaining. 0 when no selection. */
  totalCost: number;
  /** Constraint that drove infeasibility, when status === 'infeasible'. */
  bindingConstraint?: OptimizationConstraint;
  diagnostics: MilpDiagnostics;
}

// ---------------------------------------------------------------------------
// Algorithm discriminator
// ---------------------------------------------------------------------------

/**
 * The optimizer the compare card runs; `'greedy'` is selected first. Only the
 * card's state holds it: a saved scenario stores no algorithm (`ScenarioSchema`).
 */
export const ScenarioAlgorithmSchema = z.enum(['greedy', 'milp', 'milp-scenario-mean']);
export type ScenarioAlgorithm = z.infer<typeof ScenarioAlgorithmSchema>;
