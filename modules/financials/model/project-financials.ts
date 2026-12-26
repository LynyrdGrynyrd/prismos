import * as z from '@/shared/lib/zod';
import { StoredFuzzyPayoffSchema } from './fuzzy-payoff-schema';
import { GroupEstimateSchema } from './group-estimate';
import { StoredMonteCarloSchema } from './monte-carlo-schema';

/** The last year of a cash flow. A calendar year (2027) would be the discount exponent and price it near $0. */
export const LAST_CASH_FLOW_YEAR = 50;

/**
 * Financial model for a Pippin project.
 *
 * CRITICAL PROBABILITY NAMING:
 *   Pc  = probabilityCommercialSuccess  — market success GIVEN technical success (ECV input)
 *   Ps  = probabilityOverallSuccess     — Pc × Pt (DERIVED, do not set directly); not PRISM's Ps
 *   Pt  = probabilityTechnicalSuccess   — Pd × Pv (DERIVED)
 *   Pd  = probabilityDevelopmentSuccess — development stage success
 *   Pv  = probabilityValidationSuccess  — testing/validation stage success
 *   Pf  = probabilityFeasibilitySuccess — feasibility/scoping stage success
 *
 * Pc ≠ Ps. NEVER plug PRISM's Ps (an evaluation's calculations.ps) into a field that expects Pc.
 * That mistake produces a ~2× ECV error.
 *
 * Pc is also called Pcs (alias) in some Cooper papers.
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87, Appendix B.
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
  /** The costs above that someone entered as $0. Any other that is 0 is blank: nobody has said what the stage costs. */
  zeroCosts: z.array(z.enum(['feasibilityCost', 'devCost', 'validationCost', 'commercializationCost'])).exactOptional(),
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
   * Ps = Pc × Pt is derived here; PRISM's Ps is a separate estimate from the scorecard.
   * Do NOT confuse: plugging Ps here causes a ~2× ECV error.
   *
   * Used in Gate 2, 3, 4, and 5 ECV formulas.
   */
  probabilityCommercialSuccess: z.number().min(0).max(1),
  /**
   * When Pc, Pd, Pv or Pf was last entered (ISO 8601). Absent: they are the values a new project
   * starts with, or were entered before this field existed. A gate decision freezes it, so a
   * later check of the estimates can tell an estimate from a default.
   */
  probabilitiesSetAt: z.string().exactOptional(),
  /** The group estimates put in the probabilities, oldest first. `estimateSource` says which a value still rests on. */
  groupEstimates: z.array(GroupEstimateSchema).exactOptional(),

  // -------------------------------------------------------------------------
  // Derived probabilities — computed, not entered directly by user
  // -------------------------------------------------------------------------

  /**
   * Pt = Pd × Pv = probability of technical success (DERIVED, not entered).
   * Computed by derivedSuccess() in modules/financials/model/financial-calculator.ts.
   * Cached here for display and audit.
   */
  probabilityTechnicalSuccess: z.number().min(0).max(1).exactOptional(),
  /**
   * Ps = Pc × Pt = overall probability of success (DERIVED, not entered).
   * Computed from probabilityCommercialSuccess × probabilityTechnicalSuccess.
   *
   * NOTE: Not PRISM's Ps. The two are different quantities and are not expected to match
   * (Cooper equation registry, REGISTRY.md: "not the same number, do not merge"); every screen
   * labels them apart, as PS_PC_PT_LABEL and PS_PRISM_LABEL.
   */
  probabilityOverallSuccess: z.number().min(0).max(1).exactOptional(),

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
  /** Risk-Return ratio, Cooper's (P × R − C) / C with P = Ps (Pc × Pt), R = S and C the project's cost from Development on: (Ps × S − (D + V + C)) / (D + V + C). */
  riskReturnRatio: z.number().exactOptional(),
  /**
   * Productivity Index: ECV / resourcesRemaining.
   * Cooper specifies investment YET TO BE MADE, not total budget.
   * Used for portfolio ranking — highest PI projects get priority.
   */
  productivityIndex: z.number().exactOptional(),
  /** NPVI contribution: % of annual sales from new products launched in last 5 years. */
  npvi: z.number().exactOptional(),
  /** Planned cost per stage (stage name → planned cost in dollars). */
  plannedCostByStage: z.record(z.string(), z.number()).exactOptional(),
  /** Actual cost per stage (stage name → actual cost in dollars). */
  actualCostByStage: z.record(z.string(), z.number()).exactOptional(),
  /** Free-text note explaining any budget variance. */
  budgetVarianceNote: z.string().exactOptional(),
  /** Fuzzy payoff analysis: three-point NPV estimate (pessimistic, most-likely, optimistic). */
  fuzzyPayoff: StoredFuzzyPayoffSchema.exactOptional(),
  /** Monte Carlo simulation summary: config + P10/P50/P90 (no raw samples stored). */
  monteCarlo: StoredMonteCarloSchema.exactOptional(),
});

export type ProjectFinancials = z.output<typeof ProjectFinancialsSchema>;
