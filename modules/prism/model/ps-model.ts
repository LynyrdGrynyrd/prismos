/**
 * PrismOS runtime constants — DEFAULT_PS_MODEL, PRISM_CRITERIA re-export, misc.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management.
 * @see docs/research/14-ps-reconstruction.md for full Ps model reconstruction analysis.
 */

export { PRISM_CRITERIA } from '../types/prism-criteria';
export type {
  CriterionDefinition,
  SubFactorDefinition,
} from '../types/prism-criteria';
export {
  assertCriterionWeightSum,
  assertSubFactorWeightSums,
} from '../types/prism-criteria';

import type { PsModelConfig } from '../types/prism-portfolio';

// ---------------------------------------------------------------------------
// DEFAULT_PS_MODEL — lookup table (recommended default)
// ---------------------------------------------------------------------------

/**
 * Default Ps conversion model: piecewise linear interpolation from 11 published calibration points.
 *
 * IMPORTANT: Cooper has NOT disclosed the exact Ps conversion algorithm.
 * This lookup table is an approximation derived from score/probability pairs
 * directly observable in Cooper's published figures.
 *
 * UI REQUIREMENT: Always display this disclaimer near any Ps output:
 *   "Ps approximation based on published validation data (Cooper, 2025).
 *    The exact algorithm was not disclosed."
 *
 * Lookup anchors (sorted by score ascending):
 * - score=0,   ps=5    — extrapolated floor (no project should score below 5% at score 0)
 * - score=50,  ps=35   — extrapolated midpoint
 * - score=68,  ps=60   — observed: Robo-Crop evaluator LEC (RTM paper)
 * - score=72,  ps=66   — observed: multiple evaluators (ROB, RW, AMB)
 * - score=74,  ps=68   — observed: Robo-Crop mean (4 evaluators)
 * - score=76,  ps=70.6 — observed: Project XXX manager average
 * - score=78.8,ps=74   — observed: Project XXX AI (Perplexity)
 * - score=81,  ps=76   — observed: Project XXX evaluator TAM
 * - score=85,  ps=82   — observed: Robo-Crop evaluator TAM
 * - score=92,  ps=90   — observed: Project XXX evaluator EJJ
 * - score=100, ps=95   — extrapolated ceiling
 *
 * Linear fallback (also included for settings UI):
 *   Ps (%) = clamp(0, 100, 1.2255 × score - 22.56)
 *   OLS on 11 direct observations: R²=0.9969, RMSE=0.505, max error 0.775pp.
 *   @see docs/research/14-ps-reconstruction.md
 *
 * DEPRECATED (DO NOT USE): slope=1.29, intercept=-27.61
 *   These are the old AI-PRISM coefficients. They are less accurate.
 *   The correct OLS fallback is slope=1.2255, intercept=-22.56.
 *
 * @see Cooper, R.G. (2024). "AI-PRISM." PDMA kHUB.
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management, 68(4).
 * @see docs/research/14-ps-reconstruction.md
 */
export const DEFAULT_PS_MODEL: PsModelConfig = {
  type: 'lookup',
  lookup: [
    { score: 0, ps: 5 },       // extrapolated floor
    { score: 50, ps: 35 },     // extrapolated
    { score: 68, ps: 60 },     // observed: Robo-Crop evaluator LEC
    { score: 72, ps: 66 },     // observed: multiple evaluators (ROB, RW, AMB)
    { score: 74, ps: 68 },     // observed: Robo-Crop mean
    { score: 76, ps: 70.6 },   // observed: Project XXX manager avg
    { score: 78.8, ps: 74 },   // observed: Project XXX AI-PRISM
    { score: 81, ps: 76 },     // observed: Project XXX evaluator TAM
    { score: 85, ps: 82 },     // observed: Robo-Crop evaluator TAM
    { score: 92, ps: 90 },     // observed: Project XXX evaluator EJJ
    { score: 100, ps: 95 },    // extrapolated ceiling
  ],
  /**
   * OLS-fitted linear fallback on 11 direct published observations.
   * Use when: settings.psModel.type === 'linear', or as a transparency reference.
   *
   * NEVER USE: slope=1.29, intercept=-27.61 (deprecated AI-PRISM values).
   */
  linear: {
    slope: 1.2255,
    intercept: -22.56,
  },
};

// ---------------------------------------------------------------------------
// DEBATE_ZONE_THRESHOLD
// ---------------------------------------------------------------------------

/**
 * Standard deviation threshold for PRISM debate zone highlighting.
 * When σ > 1.5 on a criterion, that criterion is flagged for discussion.
 *
 * PrismOS convention — NOT specified numerically by Cooper.
 * Cooper says "high standard deviation items" become the discussion agenda.
 */
export const DEBATE_ZONE_THRESHOLD = 1.5;

// ---------------------------------------------------------------------------
// TRL scale labels (for display)
// ---------------------------------------------------------------------------

/**
 * Technology Readiness Level labels (1-9).
 * TRL field on PrismProject must be stored as number (1-9), not string.
 *
 * @see ISO 16290:2013. Space TRL definitions.
 * @see Cooper, R.G. (2025). Complementary frameworks for Stage-Gate process.
 */
export const TRL_LABELS: Record<number, string> = {
  1: 'Basic principles observed',
  2: 'Technology concept formulated',
  3: 'Experimental proof of concept',
  4: 'Technology validated in lab',
  5: 'Technology validated in relevant environment',
  6: 'Technology demonstrated in relevant environment',
  7: 'System prototype in operational environment',
  8: 'System complete and qualified',
  9: 'Actual system proven in operational environment',
};

// ---------------------------------------------------------------------------
// Gate ECV formula descriptions (for display / audit trail)
// ---------------------------------------------------------------------------

/**
 * Human-readable description of the ECV formula for each gate.
 * Used in UI tooltips and audit trail comments.
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
 */
export const GATE_ECV_FORMULA_DESCRIPTIONS: Record<number, string> = {
  1: 'Gate 1: Too early for ECV — use PRISM scorecard only',
  2: 'Gate 2: ECV = S × Ps × Pf - C × Pt × Pf - V × Pd × Pf - D × Pf - F',
  3: 'Gate 3: ECV = S × Ps - C × Pt - V × Pd - D',
  4: 'Gate 4: ECV = S × Pc × Pv - C × Pv - V',
  5: 'Gate 5: ECV = S × Pc - C',
};

// ---------------------------------------------------------------------------
// NPVI benchmark
// ---------------------------------------------------------------------------

/**
 * Industry benchmark for New Product Vitality Index.
 * NPVI = % of annual sales from products launched in the last 5 years.
 * Best-in-class benchmark: 25-32%.
 *
 * @see Cooper, R.G. (2024). Portfolio benchmarks. PDMA.
 */
export const NPVI_BENCHMARK_LOW = 0.25;
export const NPVI_BENCHMARK_HIGH = 0.32;
