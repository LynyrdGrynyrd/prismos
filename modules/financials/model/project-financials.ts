import { z } from 'zod';
import { StoredFuzzyPayoffSchema } from './fuzzy-payoff-schema';
import type { StoredFuzzyPayoff } from './fuzzy-payoff-schema';
import { StoredMonteCarloSchema } from './monte-carlo-schema';
import type { StoredMonteCarlo } from './monte-carlo-schema';

/**
 * Financial model for a PrismOS project.
 *
 * CRITICAL PROBABILITY NAMING:
 *   Pc  = probabilityCommercialSuccess  — market success GIVEN technical success (ECV input)
 *   Ps  = probabilityOverallSuccess     — Pc × Pt = PRISM output (DERIVED, do not set directly)
 *   Pt  = probabilityTechnicalSuccess   — Pd × Pv (DERIVED)
 *   Pd  = probabilityDevelopmentSuccess — development stage success
 *   Pv  = probabilityValidationSuccess  — testing/validation stage success
 *   Pf  = probabilityFeasibilitySuccess — feasibility/scoping stage success
 *
 * Pc ≠ Ps. NEVER plug prismCalculations.ps (which is Ps) into a field that expects Pc.
 * That mistake produces a ~2× ECV error.
 *
 * Pc is also called Pcs (alias) in some Cooper papers.
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
 */
export const ProjectFinancialsSchema = z.object({
  /** D = total development cost. */
  devCost: z.number().min(0),
  /** C = commercialization/launch cost. */
  commercializationCost: z.number().min(0),
  /**
   * V = testing & validation cost.
   * Separate from D to enable gate-specific ECV formulas (G3, G4).
   */
  validationCost: z.number().min(0),
  /**
   * F = feasibility/scoping cost.
   * Separate from D to enable Gate 2 ECV formula.
   */
  feasibilityCost: z.number().min(0),
  /**
   * Discount rate for PV calculation.
   * Use risk-free rate, NOT WACC — Cooper specifies probabilities carry the risk.
   * Expressed as decimal: 0.05 = 5%.
   */
  discountRate: z.number().min(0).max(1),
  /** Annual cash flow projections. Year 0 = launch year. */
  cashFlows: z.array(z.object({ year: z.number().int(), amount: z.number() })),

  // -------------------------------------------------------------------------
  // ECV probability inputs
  // CRITICAL: See JSDoc above for Pc vs Ps disambiguation.
  // -------------------------------------------------------------------------

  /**
   * Pf = probability of feasibility/scoping success (0-1).
   * Used in Gate 2 ECV formula.
   * Required if gateNumber === 2.
   */
  probabilityFeasibilitySuccess: z.number().min(0).max(1),
  /**
   * Pd = probability of development success (0-1).
   * Used in Gate 2 and Gate 3 ECV formulas.
   */
  probabilityDevelopmentSuccess: z.number().min(0).max(1),
  /**
   * Pv = probability of validation/testing success (0-1).
   * Used in Gate 2, 3, and 4 ECV formulas.
   */
  probabilityValidationSuccess: z.number().min(0).max(1),
  /**
   * Pc = probability of commercial success GIVEN technical success (0-1).
   * ALIAS: Pcs = Pc.
   *
   * WARNING: This is NOT Ps (overall success probability).
   * Ps = Pc × Pt is the PRISM output stored in prismCalculations.ps.
   * Do NOT confuse: plugging Ps here causes a ~2× ECV error.
   *
   * Used in Gate 2, 3, 4, and 5 ECV formulas.
   */
  probabilityCommercialSuccess: z.number().min(0).max(1),

  // -------------------------------------------------------------------------
  // Derived probabilities — computed, not entered directly by user
  // -------------------------------------------------------------------------

  /**
   * Pt = Pd × Pv = probability of technical success (DERIVED, not entered).
   * Computed by calculateTechProbability() in modules/financials/model/financial-calculator.ts.
   * Cached here for display and audit.
   */
  probabilityTechnicalSuccess: z.number().min(0).max(1).optional(),
  /**
   * Ps = Pc × Pt = overall probability of success (DERIVED, not entered).
   * Computed from probabilityCommercialSuccess × probabilityTechnicalSuccess.
   *
   * NOTE: This should match prismCalculations.ps when PRISM has been run.
   * If they diverge, the PRISM value takes precedence for display.
   */
  probabilityOverallSuccess: z.number().min(0).max(1).optional(),

  // -------------------------------------------------------------------------
  // Resource tracking — PI uses remaining, not total
  // -------------------------------------------------------------------------

  /**
   * Investment yet to be made to complete the project.
   * Cooper specifies PI = ECV / resourcesRemaining (NOT total budget).
   * Use this field in PI calculations — NEVER divide ECV by total devCost.
   */
  resourcesRemaining: z.number().min(0),
  /** Unit for resourcesRemaining. */
  resourcesRemainingUnit: z.enum(['dollars', 'person-days']),

  // -------------------------------------------------------------------------
  // Agile ECV inputs
  // -------------------------------------------------------------------------

  /** N = planned number of sprints/iterations. Used only for agile ECV variant. */
  plannedIterations: z.number().int().min(1).optional(),

  // -------------------------------------------------------------------------
  // Derived outputs (computed and cached for display)
  // -------------------------------------------------------------------------

  /** PV = present value of cash flows. Computed from cashFlows + discountRate. */
  pv: z.number(),
  /**
   * Gate-specific ECV (formula varies by project.gateNumber).
   * Null at Gate 1: too early for ECV, the PRISM scorecard stands alone.
   * Never use a single "standard" ECV formula across all gates.
   */
  ecv: z.number().nullable(),
  /** Two-factor ECV: ECV = [(PV × Pcs - C) × Pts] - D */
  ecvTwoFactor: z.number().optional(),
  /** Agile ECV with RM-Factor (N-iteration model). */
  ecvAgile: z.number().optional(),
  /** Risk-Return ratio: (P × R - C) / C */
  riskReturnRatio: z.number().optional(),
  /**
   * Productivity Index: ECV / resourcesRemaining.
   * Cooper specifies investment YET TO BE MADE, not total budget.
   * Used for portfolio ranking — highest PI projects get priority.
   */
  productivityIndex: z.number().optional(),
  /** NPVI contribution: % of annual sales from new products launched in last 5 years. */
  npvi: z.number().optional(),
  /** Planned cost per stage (stage name → planned cost in dollars). */
  plannedCostByStage: z.record(z.string(), z.number()).optional(),
  /** Actual cost per stage (stage name → actual cost in dollars). */
  actualCostByStage: z.record(z.string(), z.number()).optional(),
  /** Free-text note explaining any budget variance. */
  budgetVarianceNote: z.string().optional(),
  /** Fuzzy payoff analysis: three-point NPV estimate (pessimistic, most-likely, optimistic). */
  fuzzyPayoff: StoredFuzzyPayoffSchema.optional(),
  /** Monte Carlo simulation summary: config + P10/P50/P90 (no raw samples stored). */
  monteCarlo: StoredMonteCarloSchema.optional(),
});

export interface ProjectFinancials {
  devCost: number;
  commercializationCost: number;
  validationCost: number;
  feasibilityCost: number;
  discountRate: number;
  cashFlows: { year: number; amount: number }[];

  // Probability inputs
  probabilityFeasibilitySuccess: number;
  probabilityDevelopmentSuccess: number;
  probabilityValidationSuccess: number;
  /**
   * Pc = probability of commercial success GIVEN technical success (0-1).
   * ALIAS: Pcs = Pc.
   * WARNING: Pc ≠ Ps. Do NOT confuse with probabilityOverallSuccess.
   */
  probabilityCommercialSuccess: number;

  // Derived probabilities
  /** Pt = Pd × Pv (DERIVED). */
  probabilityTechnicalSuccess?: number;
  /** Ps = Pc × Pt (DERIVED). WARNING: Ps ≠ Pc. */
  probabilityOverallSuccess?: number;

  // Resource tracking
  /** Investment yet to be made. PI = ECV / resourcesRemaining. NEVER use total budget. */
  resourcesRemaining: number;
  resourcesRemainingUnit: 'dollars' | 'person-days';

  // Agile inputs
  plannedIterations?: number;

  // Derived outputs
  pv: number;
  /** Null at Gate 1 (too early for ECV). */
  ecv: number | null;
  ecvTwoFactor?: number;
  ecvAgile?: number;
  riskReturnRatio?: number;
  /** PI = ECV / resourcesRemaining. NEVER divide by total devCost. */
  productivityIndex?: number;
  npvi?: number;
  /** Planned cost per stage (stage name → planned cost in dollars). */
  plannedCostByStage?: Record<string, number>;
  /** Actual cost per stage (stage name → actual cost in dollars). */
  actualCostByStage?: Record<string, number>;
  /** Free-text note explaining any budget variance. */
  budgetVarianceNote?: string;
  /** Fuzzy payoff analysis: three-point NPV estimate (pessimistic, most-likely, optimistic). */
  fuzzyPayoff?: StoredFuzzyPayoff;
  /** Monte Carlo simulation summary: config + P10/P50/P90 (no raw samples stored). */
  monteCarlo?: StoredMonteCarlo;
}
