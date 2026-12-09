/**
 * Portfolio-optimizer shared types.
 *
 * `OptimizationConstraint` is a discriminated union; each variant carries a
 * `version` literal so changing a shape later requires bumping that variant's
 * version and writing a migration (forward-compat for saved scenarios).
 */

import { z } from '@/shared/lib/zod';
import { InnovationTypeSchema, type InnovationType } from '@/modules/projects/model';

export const OptimizationConstraintSchema = z.discriminatedUnion('type', [
  z.object({
    version: z.literal(1),
    type: z.literal('budget'),
    /** Maximum total `resourcesRemaining` across selected projects. */
    max: z.number().nonnegative(),
  }),
  z.object({
    version: z.literal(1),
    type: z.literal('strategicBucket'),
    innovationType: InnovationTypeSchema,
    /** Minimum fraction of total budget that must go to projects of this innovation type. */
    minFraction: z.number().min(0).max(1).exactOptional(),
    /** Maximum fraction allowed. */
    maxFraction: z.number().min(0).max(1).exactOptional(),
  }),
  z.object({
    version: z.literal(1),
    type: z.literal('gateStageCap'),
    /** Maximum number of selected projects whose `gateNumber` equals this gate. */
    gateNumber: z.number().int().min(1).max(5),
    max: z.number().int().nonnegative(),
  }),
  z.object({
    version: z.literal(1),
    type: z.literal('mutex'),
    /** At most one of these projects may be selected. */
    projectIds: z.array(z.string()).min(2),
  }),
  z.object({
    version: z.literal(1),
    type: z.literal('prerequisite'),
    /** Selecting `dependent` requires also selecting `requires`. */
    dependent: z.string(),
    requires: z.string(),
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
  /** Best feasible solution found before timeout, when status === 'timeout'. */
  bestFeasible?: { selectedProjectIds: string[]; totalEcv: number; totalCost: number };
  diagnostics: MilpDiagnostics;
}

// ---------------------------------------------------------------------------
// Algorithm discriminator (extends the saved-scenario shape)
// ---------------------------------------------------------------------------

/**
 * Saved scenarios carry which optimizer produced them. `'greedy'` is the
 * default; existing pre-v0.3.0 scenarios without the field default to
 * `'greedy'` at parse time.
 */
export const ScenarioAlgorithmSchema = z.enum(['greedy', 'milp', 'milp-scenario-mean']);
export type ScenarioAlgorithm = z.infer<typeof ScenarioAlgorithmSchema>;

// Re-export InnovationType so other files can avoid a separate import
export type { InnovationType };
