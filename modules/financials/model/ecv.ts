/**
 * ECV (Expected Commercial Value) types — formula variants and gate-specific formulas.
 *
 * CRITICAL: ECV formula changes at each gate. Always dispatch on project.gateNumber.
 * Using a single "standard" ECV formula across all gates is WRONG for this codebase.
 *
 * Gate-specific formulas (Cooper, 2023):
 *   Gate 5: ECV = S × Pc - C
 *   Gate 4: ECV = S × Pc × Pv - C × Pv - V
 *   Gate 3: ECV = S × Ps - C × Pt - V × Pd - D        (Pt = Pd × Pv; Ps = Pc × Pt)
 *   Gate 2: ECV = S × Ps × Pf - C × Pt × Pf - V × Pd × Pf - D × Pf - F
 *   Gate 1: Too early — return null, display scorecard only
 *
 * Variable legend:
 *   S  = payoff (discounted at risk-free rate, NOT WACC — probabilities carry the risk)
 *   Pc = probability of commercial success given technical success (≠ Ps!)
 *   Pv = probability of validation/testing success
 *   Pd = probability of development success
 *   Pt = Pd × Pv = probability of technical success (derived)
 *   Ps = Pc × Pt = overall probability of success (derived; also output of PRISM)
 *   Pf = probability of feasibility success
 *   C  = commercialization cost
 *   V  = validation/testing cost
 *   D  = development cost
 *   F  = feasibility/scoping cost
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
 */

import { z } from 'zod';

// ---------------------------------------------------------------------------
// ECV Formula Variant Enum
// ---------------------------------------------------------------------------

/**
 * Which ECV formula variant is stored or displayed.
 *
 * - 'gate-specific'  (DEFAULT): Uses the gate-appropriate formula (G2-G5).
 *   This is the only correct choice for live portfolio calculations.
 * - 'standard':      ECV = Pts × PV - (D + C). Simplified single-probability version.
 * - 'two-factor':    ECV = [(PV × Pcs - C) × Pts] - D. Separates technical vs. commercial risk.
 * - 'agile':         ECV = R × P - C × RM_Factor. For sprint-based development (N iterations).
 */
export const EcvFormulaVariantSchema = z.enum([
  'gate-specific',
  'standard',
  'two-factor',
  'agile',
]);
export type EcvFormulaVariant = z.infer<typeof EcvFormulaVariantSchema>;

// ---------------------------------------------------------------------------
// Gate ECV snapshot (stored at time of gate decision)
// ---------------------------------------------------------------------------

/**
 * A point-in-time ECV snapshot stored at each gate decision.
 * Used for Dynamic ECV time-series charts.
 *
 * @see Cooper, R.G. (2024). "Maximizing Productivity in Product Innovation." PDMA.
 */
export const EcvSnapshotSchema = z.object({
  gateNumber: z.number().int().min(1).max(5),
  /** ISO 8601 date when this snapshot was taken. */
  capturedAt: z.string(),
  /** ECV value using the gate-specific formula. Null if gate 1 (too early). */
  ecv: z.number().nullable(),
  /** Formula variant used to compute this snapshot. */
  formulaVariant: EcvFormulaVariantSchema,
  /** Input values at snapshot time (for audit trail). */
  inputs: z.object({
    /** S = payoff (PV of cash flows). */
    payoff: z.number(),
    /** Pc = probability of commercial success given technical success. NOT Ps. */
    probabilityCommercialSuccess: z.number().min(0).max(1),
    /** Pv = probability of validation success. */
    probabilityValidationSuccess: z.number().min(0).max(1),
    /** Pd = probability of development success. */
    probabilityDevelopmentSuccess: z.number().min(0).max(1),
    /** Pf = probability of feasibility success. */
    probabilityFeasibilitySuccess: z.number().min(0).max(1),
    /** C = commercialization cost. */
    commercializationCost: z.number(),
    /** V = validation cost. */
    validationCost: z.number(),
    /** D = development cost. */
    devCost: z.number(),
    /** F = feasibility/scoping cost. */
    feasibilityCost: z.number(),
  }),
});

export interface EcvSnapshot {
  gateNumber: number;
  /** ISO 8601 date when this snapshot was taken. */
  capturedAt: string;
  /** ECV value using the gate-specific formula. Null if gate 1 (too early). */
  ecv: number | null;
  /** Formula variant used to compute this snapshot. */
  formulaVariant: EcvFormulaVariant;
  /** Input values at snapshot time (for audit trail). */
  inputs: {
    /** S = payoff (PV of cash flows). */
    payoff: number;
    /** Pc = probability of commercial success given technical success. NOT Ps. */
    probabilityCommercialSuccess: number;
    /** Pv = probability of validation success. */
    probabilityValidationSuccess: number;
    /** Pd = probability of development success. */
    probabilityDevelopmentSuccess: number;
    /** Pf = probability of feasibility success. */
    probabilityFeasibilitySuccess: number;
    /** C = commercialization cost. */
    commercializationCost: number;
    /** V = validation cost. */
    validationCost: number;
    /** D = development cost. */
    devCost: number;
    /** F = feasibility/scoping cost. */
    feasibilityCost: number;
  };
}

// ---------------------------------------------------------------------------
// Agile ECV inputs (RM-Factor)
// ---------------------------------------------------------------------------

/**
 * Agile ECV (N-iteration sprint model).
 *
 * ECV = R × P - C × RM_Factor
 * RM_Factor = (1/N) × (1-P) / (1 - P^(1/N))
 *
 * @see Cooper, R.G. (2023). "Agile-Stage-Gate." PDMA.
 */
export const AgileEcvInputsSchema = z.object({
  /** N = number of planned sprints/iterations. */
  plannedIterations: z.number().int().min(1),
  /** R = expected reward (PV of payoff). */
  reward: z.number(),
  /** P = probability of project success. */
  probability: z.number().min(0).max(1),
  /** C = total project cost. */
  cost: z.number(),
});

export interface AgileEcvInputs {
  plannedIterations: number;
  reward: number;
  probability: number;
  cost: number;
}

export type EcvSnapshotInput = z.infer<typeof EcvSnapshotSchema>;
export type AgileEcvInputsInput = z.infer<typeof AgileEcvInputsSchema>;
