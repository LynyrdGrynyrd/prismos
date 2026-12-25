/**
 * PrismOS Financial Calculator — pure functions for ECV, PI, Risk-Return, and related metrics.
 *
 * All functions are pure: no side effects, no React/Zustand/repo imports.
 * Division by zero always returns null, never NaN or Infinity.
 * Probabilities are 0–1 (not 0–100).
 * ECV may be negative — negative ECV is a valid result and is NOT guarded against.
 *
 * PRIMARY formula: calculateEcvForGate() — gate-specific dispatch.
 * All other ECV variants are secondary / backward-compatible.
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87, Appendix B.
 * @see Cooper, R.G. (2019). "Expected Commercial Value of New-Product Projects." bobcooper.ca.
 * @see docs/research/02-ecv-financial-models.md
 */

import type { ProjectFinancials } from './project-financials';
import { costsAhead } from './costs-ahead';

// ---------------------------------------------------------------------------
// 1. Present Value
// ---------------------------------------------------------------------------

/**
 * Discounted present value of a set of cash flows.
 *
 * PV = Σ [ CF_t / (1 + r)^t ]
 *
 * Cooper specifies using the risk-free rate (not WACC) because probabilities
 * already carry the project-specific risk in ECV formulas.
 *
 * @param cashFlows - Array of { year, amount } pairs. Year 0 = launch year.
 * @param discountRate - Annual discount rate as decimal (0.05 = 5%).
 * @returns PV of all cash flows. Returns 0 for empty array.
 *
 * @see Cooper, R.G. (2019). "Expected Commercial Value." bobcooper.ca.
 */
export function calculatePV(
  cashFlows: { year: number; amount: number }[],
  discountRate: number,
): number {
  if (cashFlows.length === 0) return 0;
  return cashFlows.reduce((sum, cf) => {
    return sum + cf.amount / Math.pow(1 + discountRate, cf.year);
  }, 0);
}

// ---------------------------------------------------------------------------
// 2. Gate-Specific ECV (PRIMARY — use this for all portfolio calculations)
// ---------------------------------------------------------------------------

/** The name for the ECV's Ps = Pc × Pt, so it never reads as the PRISM estimate. */
export const PS_PC_PT_LABEL = 'Ps (Pc × Pt)';

/**
 * Cooper's gate-specific ECV formulas as the screens print them (the Financials reference, the ECV
 * calculator and the method page); a test evaluates each against calculateEcvForGate. Gate 1 has none.
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87, Appendix B.
 */
export const GATE_ECV_FORMULA: Record<2 | 3 | 4 | 5, string> = {
  5: 'ECV = S × Pc − C',
  4: 'ECV = S × Pc × Pv − C × Pv − V',
  3: 'ECV = S × Ps − C × Pt − V × Pd − D',
  2: 'ECV = S × Ps × Pf − C × Pt × Pf − V × Pd × Pf − D × Pf − F',
};

/**
 * Shown wherever the Gate 2 formula is printed: PrismOS's payoff term differs from Cooper's print
 * (the Gate 2 case of calculateEcvForGate; owner's ruling, 2026-12-15).
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87, Appendix B, journal p.86.
 * @see docs/research/sources/cooper-equation-registry/EXACT-READINGS-2023.md (the printed Gate 2 line)
 */
export const GATE_2_PAYOFF_NOTE =
  'Cooper (2023, p.86) prints the Gate 2 payoff term as S × Ps, without Pf. PrismOS applies Pf to it, as Cooper does to the C, V and D terms.';

/**
 * The ECV's derived probabilities: technical success Pt = Pd × Pv, and overall success
 * Ps = Pc × Pt. Ps here is never PRISM's Ps estimate.
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87, Appendix B.
 */
export function derivedSuccess(pc: number, pd: number, pv: number): { pt: number; ps: number } {
  const pt = pd * pv;
  return { pt, ps: pc * pt };
}

/** The letters of Cooper's ECV formulas, by name, so no two can be swapped in a call. */
export interface EcvInputs {
  /** Payoff: the PV of the project's future earnings, discounted at the risk-free rate. */
  s: number;
  /** Probability of commercial success GIVEN technical success (Pc / Pcs). NOT Ps. */
  pc: number;
  /** Probability of development stage success. */
  pd: number;
  /** Probability of validation/testing stage success. */
  pv: number;
  /** Probability of feasibility/scoping stage success. */
  pf: number;
  /** Commercialization/launch cost. */
  c: number;
  /** Validation/testing stage cost. */
  v: number;
  /** Development stage cost. */
  d: number;
  /** Feasibility/scoping stage cost. */
  f: number;
}

/**
 * Gate-specific Expected Commercial Value — the PRIMARY ECV function.
 *
 * Formula changes at each gate (Cooper 2023, Appendix B, journal p.86):
 *
 *   Gate 5: ECV = S × Pc - C
 *   Gate 4: ECV = S × Pc × Pv - C × Pv - V
 *   Gate 3: ECV = S × Ps - C × Pt - V × Pd - D
 *           where Ps = Pc × Pd × Pv, Pt = Pd × Pv
 *   Gate 2: ECV = S × Ps × Pf - C × Pt × Pf - V × Pd × Pf - D × Pf - F
 *   Gate 1: return null (too early — use PRISM scorecard only)
 *
 * CRITICAL: Pc ≠ Ps. Never plug PRISM's Ps (PrismCalculations.ps) into this function's
 * `pc` parameter. That mistake produces a ~2× ECV error.
 *
 * ECV can be negative — this is a valid result indicating the project's expected
 * value is less than its remaining cost. Do NOT guard against negative results.
 *
 * @param gateNumber - Gate number 1–5. Controls formula selection.
 * @returns Gate-specific ECV value, or null if gateNumber === 1.
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87, Appendix B.
 * @see docs/research/02-ecv-financial-models.md (in-repo gate formula reference)
 * @see docs/research/sources/cooper-2023-ecv-high-uncertainty.md
 */
export function calculateEcvForGate(
  gateNumber: number,
  { s, pc, pd, pv, pf, c, v, d, f }: EcvInputs,
): number | null {
  const { pt, ps } = derivedSuccess(pc, pd, pv);

  switch (gateNumber) {
    case 5:
      // ECV = S × Pc - C
      return s * pc - c;

    case 4:
      // ECV = S × Pc × Pv - C × Pv - V
      return s * pc * pv - c * pv - v;

    case 3:
      // ECV = S × Ps - C × Pt - V × Pd - D
      return s * ps - c * pt - v * pd - d;

    case 2:
      // ECV = S × Ps × Pf - C × Pt × Pf - V × Pd × Pf - D × Pf - F
      // Cooper (2023, Appendix B) prints the payoff term as S × Ps, with no Pf, while the C, V and D terms
      // carry Pf (F stands alone); that reads as a typesetting slip. PrismOS applies Pf to S as well, the form that
      // equals Pf × (the Gate 3 ECV) − F (owner's ruling, 2026-12-15).
      return s * ps * pf - c * pt * pf - v * pd * pf - d * pf - f;

    case 1:
    default:
      // Gate 1: too early for reliable financial analysis
      return null;
  }
}

/** A project's inputs to the formula at `gate`: its payoff, its probabilities and the costs still ahead there. */
export function ecvInputs(financials: ProjectFinancials, gate: number): EcvInputs {
  const ahead = costsAhead(financials, gate);
  return {
    s: financials.pv,
    pc: financials.probabilityCommercialSuccess,
    pd: financials.probabilityDevelopmentSuccess,
    pv: financials.probabilityValidationSuccess,
    pf: financials.probabilityFeasibilitySuccess,
    c: ahead.commercializationCost,
    v: ahead.validationCost,
    d: ahead.devCost,
    f: ahead.feasibilityCost,
  };
}

// ---------------------------------------------------------------------------
// 3. Standard ECV (simplified single-probability variant)
// ---------------------------------------------------------------------------

/**
 * Standard ECV — simplified single-probability version.
 *
 * ECV = Pts × PV - (D + C)
 *
 * This collapses the gate-specific structure for backward compatibility or
 * early-stage quick estimation. Prefer calculateEcvForGate() for live portfolio
 * calculations.
 *
 * @param pts - Overall probability of success (Ps, 0–1).
 * @param pv  - Present value of future cash flows.
 * @param devCost - Development cost (D).
 * @param commCost - Commercialization/launch cost (C).
 * @returns Simplified ECV. Can be negative.
 *
 * @see Cooper, R.G. (2025). "AI-PRISM: A New Lens for Predicting New Product Success." PDMA kHUB, 28 Feb 2025, p.5.
 */
export function calculateEcvStandard(
  pts: number,
  pv: number,
  devCost: number,
  commCost: number,
): number {
  // ECV = Pts × PV - (D + C)
  return pts * pv - (devCost + commCost);
}

// ---------------------------------------------------------------------------
// 4. Two-Factor ECV
// ---------------------------------------------------------------------------

/**
 * Two-factor ECV — separates technical risk (Pts) from commercial risk (Pcs).
 *
 * ECV = [(PV × Pcs - C) × Pts] - D
 *
 * This variant explicitly shows the value of technical success as an option
 * on the commercial payoff. Preferred over standard ECV when Pc (commercial)
 * and Pt (technical) estimates are available separately.
 *
 * @param pts  - Probability of technical success (Pts = Pt, 0–1). Not the overall Ps.
 * @param pcs  - Probability of commercial success given technical success (Pcs = Pc, 0–1).
 * @param pv   - Present value of future cash flows.
 * @param devCost  - Development cost (D).
 * @param commCost - Commercialization/launch cost (C).
 * @returns Two-factor ECV. Can be negative.
 *
 * @see Cooper, R.G. (2019). "Expected Commercial Value." bobcooper.ca.
 */
export function calculateEcvTwoFactor(
  pts: number,
  pcs: number,
  pv: number,
  devCost: number,
  commCost: number,
): number {
  // ECV = [(PV × Pcs - C) × Pts] - D
  return (pv * pcs - commCost) * pts - devCost;
}

// ---------------------------------------------------------------------------
// 5. RM-Factor (Agile ECV helper)
// ---------------------------------------------------------------------------

/**
 * Risk-Mitigation Factor for Agile-Stage-Gate (N-iteration model).
 *
 * RM_Factor = (1/N) × (1 - P) / (1 - P^(1/N))
 *
 * RM_Factor represents the fraction of total cost committed per sprint,
 * adjusted for the probability that the project may be cancelled at any sprint.
 * A higher P means less risk mitigation is needed → RM_Factor approaches 1.
 *
 * Edge cases:
 *   N <= 0  → return null (invalid)
 *   N = 1   → return 1 (single iteration, no risk spread)
 *   P = 0   → return 1/N (all cost risked per iteration, no rescue probability)
 *   P = 1   → return 1 (the limit: a project sure to go on spends its whole cost)
 *
 * @param probability  - Overall probability of project success (P, 0–1).
 * @param iterations   - Number of planned sprints/iterations (N, integer ≥ 1).
 * @returns RM_Factor value, or null if iterations ≤ 0.
 *
 * @see Cooper, R.G. (2023). "Agile-Stage-Gate." PDMA.
 */
export function calculateRmFactor(
  probability: number,
  iterations: number,
): number | null {
  if (iterations <= 0) return null;
  if (iterations === 1) return 1;
  if (probability >= 1) return 1;
  if (probability <= 0) return 1 / iterations;

  // RM_Factor = (1/N) × (1-P) / (1 - P^(1/N))
  const n = iterations;
  const p = probability;
  const pInvN = Math.pow(p, 1 / n);
  const denominator = 1 - pInvN;

  // Guard: denominator should be non-zero given P < 1, but be explicit
  if (denominator === 0) return null;

  return (1 / n) * ((1 - p) / denominator);
}

// ---------------------------------------------------------------------------
// 6. Agile ECV
// ---------------------------------------------------------------------------

/**
 * Agile ECV (N-iteration sprint model).
 *
 * ECV = R × P - C × RM_Factor
 *
 * Applies the RM-Factor to reduce the effective cost risk across sprint iterations.
 * Higher iteration count with uncertain probability → lower effective cost exposure.
 *
 * @param revenue    - Reward if the project succeeds (R): the payoff, usually the PV of future earnings (S).
 * @param probability - Overall probability of project success (P, 0–1).
 * @param cost       - Total project cost (C).
 * @param iterations - Number of planned sprints/iterations (N).
 * @returns Agile ECV, or null if RM_Factor cannot be computed.
 *
 * @see Cooper, R.G. (2023). "Agile-Stage-Gate." PDMA.
 */
export function calculateEcvAgile(
  revenue: number,
  probability: number,
  cost: number,
  iterations: number,
): number | null {
  const rmFactor = calculateRmFactor(probability, iterations);
  if (rmFactor === null) return null;

  // ECV = R × P - C × RM_Factor
  return revenue * probability - cost * rmFactor;
}

// ---------------------------------------------------------------------------
// 7. Risk-Return Ratio (single stage)
// ---------------------------------------------------------------------------

/**
 * Risk-Return Ratio — single stage.
 *
 * RR = (P × R - C) / C
 *
 * Measures net expected gain per unit of cost. RR > 0 indicates positive
 * expected value. Used as a quick portfolio screening metric.
 *
 * @param probability - Project success probability (P, 0–1).
 * @param revenue     - Reward if the project succeeds (R): the payoff, usually the PV of future earnings (S).
 * @param cost        - Project cost (C).
 * @returns Risk-Return ratio, or null if cost === 0.
 *
 * @see Cooper, R.G. (2019). "Expected Commercial Value of New-Product Projects." bobcooper.ca, p.5.
 */
export function calculateRiskReturnRatio(
  probability: number,
  revenue: number,
  cost: number,
): number | null {
  if (cost === 0) return null;

  // RR = (P × R - C) / C
  return (probability * revenue - cost) / cost;
}

// ---------------------------------------------------------------------------
// 8. Risk-Return Ratio (Agile / N-iteration)
// ---------------------------------------------------------------------------

/**
 * Risk-Return Ratio — Agile / N-iteration variant.
 *
 * RR = [N × (P × R - RM_Factor × C)] / C
 *
 * Scales the risk-return calculation across N sprint iterations.
 *
 * @param probability - Project success probability (P, 0–1).
 * @param revenue     - Reward if the project succeeds (R): the payoff, usually the PV of future earnings (S).
 * @param cost        - Total project cost (C).
 * @param iterations  - Number of planned sprints/iterations (N).
 * @returns Agile Risk-Return ratio, or null if cost === 0 or RM_Factor is invalid.
 *
 * @see Cooper, R.G. (2023). "Agile-Stage-Gate." PDMA.
 */
export function calculateRiskReturnAgile(
  probability: number,
  revenue: number,
  cost: number,
  iterations: number,
): number | null {
  if (cost === 0) return null;

  const rmFactor = calculateRmFactor(probability, iterations);
  if (rmFactor === null) return null;

  // RR = [N × (P × R - RM_Factor × C)] / C
  return (iterations * (probability * revenue - rmFactor * cost)) / cost;
}

// ---------------------------------------------------------------------------
// 9. Productivity Index
// ---------------------------------------------------------------------------

/**
 * Productivity Index — primary portfolio ranking metric.
 *
 * PI = ECV / Resources_Remaining
 *
 * "Resources remaining" = investment yet to be made to complete the project.
 * Cooper explicitly specifies go-forward costs only (sunk costs excluded).
 *
 * IMPORTANT: PI uses ECV, NOT NPV. See spec §5.4 and financial review.
 * IMPORTANT: Use resourcesRemaining (future investment), NOT total devCost.
 *
 * Projects are force-ranked 1–N by PI descending. Those above the resource
 * budget line are funded; those below are placed on hold.
 *
 * @param ecv               - Expected Commercial Value (may be negative).
 * @param resourcesRemaining - Investment yet to be made (> 0).
 * @returns PI value, or null if resourcesRemaining === 0.
 *
 * @see Cooper, R.G. (2021). "Unlocking Pipeline Gridlock." Innovation Management.
 * @see Cooper, R.G. (2019). "Expected Commercial Value of New-Product Projects." bobcooper.ca, pp. 8–9 (PI = ECV / investment yet to be made).
 */
export function calculateProductivityIndex(
  ecv: number,
  resourcesRemaining: number,
): number | null {
  if (resourcesRemaining === 0) return null;

  // PI = ECV / Resources_Remaining
  return ecv / resourcesRemaining;
}

/** PI rating bands for the PI calculator: a PrismOS convention, as Cooper publishes no PI bands. */
export type PiBand = 'poor' | 'fair' | 'good' | 'best-in-class';

/** Below 0.5 poor, below 1.0 fair, up to 3.0 good, above that best-in-class (PrismOS convention). */
export function piBand(pi: number): PiBand {
  if (pi < 0.5) return 'poor';
  if (pi < 1) return 'fair';
  if (pi <= 3) return 'good';
  return 'best-in-class';
}

// ---------------------------------------------------------------------------
// 10. Technical Probability Scoring (Cooper 2023, Table 2)
// ---------------------------------------------------------------------------

/**
 * Probability of technical success from Cooper's four factors, each scored 1–10, 10 the favourable
 * end. Pt covers development and validation together, so Pd = Pt / Pv (the paper's worked case:
 * 0.50 / 0.80 = 62.5%).
 *
 * Formula: clamp(9.0 × Mean(factors) + 5.5, 0, 100). The printed anchors check exactly: a mean of
 * 1 → 14.5%, 4 → 41.5%, 7 → 68.5%, 10 → 95.5%.
 *
 *   - techGap:             Technical Gap
 *   - complexity:          Project Complexity
 *   - skillBase:           Technology Skill Base
 *   - peopleAndFacilities: Availability of People & Facilities
 *
 * @param factors - The four factor scores (each 1–10).
 * @returns Technical success probability as a percentage (0–100).
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High
 *   Uncertainty Exists." IEEE Engineering Management Review 51(2), 75–87, Table 2 (journal p.83).
 * @see docs/research/sources/cooper-equation-registry/REGISTRY.md, row 10.
 */
export function calculateTechProbability(factors: {
  techGap: number;
  complexity: number;
  skillBase: number;
  peopleAndFacilities: number;
}): number {
  const mean =
    (factors.techGap + factors.complexity + factors.skillBase + factors.peopleAndFacilities) / 4;

  // Formula: 9.0 × Mean + 5.5, clamped to [0, 100]
  const raw = 9.0 * mean + 5.5;
  return Math.max(0, Math.min(100, raw));
}

// ---------------------------------------------------------------------------
// 11. New Product Vitality Index (NPVI)
// ---------------------------------------------------------------------------

/**
 * New Product Vitality Index — portfolio-level performance metric.
 *
 * NPVI = % of total annual sales from products launched in the last N years.
 *
 * Industry benchmarks (IRI / Cooper 2024):
 *   - Best-in-class: 25–32%
 *   - IRI study average: 22.4%
 *   - Under-performing: < 20%
 *
 * @param launchedProducts  - Products with launchDate (ISO 8601) and annualRevenue.
 * @param totalAnnualSales  - Total portfolio annual sales (same currency unit).
 * @param lookbackYears     - Lookback window in years (default: 5).
 * @param referenceDate     - Date the cutoff is computed from (default: `new Date()`).
 *                            Lifted to a parameter for deterministic snapshots and forward-looking
 *                            projections (`calculateProjectedPortfolioNpvi` passes a future anchor).
 * @returns NPVI as decimal (0–1), or null if totalAnnualSales === 0.
 *
 * @see Cooper, R.G., Desai, M., Green, L. & Kleinschmidt, E.J. (2024). "Strategies to Improve Portfolio Management of New Products." Research-Technology Management, 67(1), 55–66.
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA. (NPVI definition + portfolio context)
 * @see docs/research/02-ecv-financial-models.md (in-repo NPVI section + benchmark history)
 * @see docs/research/sources/cooper-2024-ai-npd-rtm.md
 */
export function calculateNpvi(
  launchedProducts: { launchDate: string; annualRevenue: number }[],
  totalAnnualSales: number,
  lookbackYears = 5,
  referenceDate: Date = new Date(),
): number | null {
  if (totalAnnualSales === 0) return null;

  const cutoffDate = new Date(referenceDate);
  cutoffDate.setFullYear(cutoffDate.getFullYear() - lookbackYears);

  const recentRevenue = launchedProducts.reduce((sum, product) => {
    const launch = new Date(product.launchDate);
    if (launch >= cutoffDate) {
      return sum + product.annualRevenue;
    }
    return sum;
  }, 0);

  return recentRevenue / totalAnnualSales;
}

// ---------------------------------------------------------------------------
// 12. Orchestrator — calculateAllFinancials
// ---------------------------------------------------------------------------

/**
 * Orchestrator: compute all derived financial fields from a ProjectFinancials object.
 *
 * Calculates and returns a new ProjectFinancials object with all derived fields
 * populated:
 *   - pv (present value)
 *   - probabilityTechnicalSuccess (Pt = Pd × Pv)
 *   - probabilityOverallSuccess (Ps = Pc × Pt)
 *   - ecv (gate-specific, on the costs still ahead)
 *   - resourcesRemaining, when it is in dollars (the costs still ahead)
 *   - riskReturnRatio
 *   - productivityIndex
 *
 * Does NOT mutate the input — returns a new object via spread.
 *
 * CRITICAL: gateNumber drives ECV formula selection. At Gate 1 (too early) and without a cash flow
 * (nothing to weigh the costs against), ecv is null and productivityIndex is undefined.
 *
 * @param financials  - Source ProjectFinancials (input).
 * @param gateNumber  - Current gate number (1–5).
 * @returns New ProjectFinancials with all derived fields computed.
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87, Appendix B.
 */
export function calculateAllFinancials(
  financials: ProjectFinancials,
  gateNumber: number,
): ProjectFinancials {
  const {
    cashFlows,
    discountRate,
    probabilityDevelopmentSuccess: pd,
    probabilityValidationSuccess: pv,
    probabilityCommercialSuccess: pc,
    commercializationCost: c,
    devCost: d,
  } = financials;

  // 1. Present Value
  const pvValue = calculatePV(cashFlows, discountRate);

  // 2. Derived probabilities
  const { pt, ps } = derivedSuccess(pc, pd, pv);

  // 3. Gate-specific ECV (primary), on the costs still ahead.
  // Null at Gate 1 (too early) and without a cash flow (no payoff to weigh), and then no productivity index either.
  const ecvValue = cashFlows.length === 0 ? null : calculateEcvForGate(gateNumber, ecvInputs({ ...financials, pv: pvValue }, gateNumber));

  // The investment yet to be made: the same costs the ECV counts. Person-days have no cost to come from, so they stay as entered.
  const resourcesRemaining =
    financials.resourcesRemainingUnit === 'dollars' ? costsAhead(financials, gateNumber).total : financials.resourcesRemaining;

  // 4. Risk-Return Ratio on the whole project's cost from Development on, the C of Cooper's (P × R − C) / C.
  const riskReturnRatioValue = calculateRiskReturnRatio(ps, pvValue, d + financials.validationCost + c) ?? undefined;

  // 5. Productivity Index
  const productivityIndexValue =
    ecvValue === null ? undefined : (calculateProductivityIndex(ecvValue, resourcesRemaining) ?? undefined);

  // Drop the optional derived outputs first, so a stale value does not survive
  // when this run cannot compute it (PI at Gate 1, for example).
  const { riskReturnRatio: _riskReturnRatio, productivityIndex: _productivityIndex, ...inputs } = financials;
  return {
    ...inputs,
    pv: pvValue,
    probabilityTechnicalSuccess: pt,
    probabilityOverallSuccess: ps,
    resourcesRemaining,
    ecv: ecvValue,
    ...(riskReturnRatioValue === undefined ? {} : { riskReturnRatio: riskReturnRatioValue }),
    ...(productivityIndexValue === undefined ? {} : { productivityIndex: productivityIndexValue }),
  };
}
