/**
 * The Ps model: how a PRISM total score (0-100) converts to Ps, its default, and the debate threshold.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management.
 * @see docs/research/14-ps-reconstruction.md for full Ps model reconstruction analysis.
 */

import { z } from 'zod';
import { PsModelTypeSchema } from '@/modules/projects/model';
import type { PsModelType } from '@/modules/projects/model';

export const PsModelConfigSchema = z.object({
  type: PsModelTypeSchema,
  /** Linear model: Ps = clamp(0,100, slope × score + intercept). OLS fallback: slope=1.2255, intercept=-22.56. */
  linear: z
    .object({
      slope: z.number(),
      intercept: z.number(),
    })
    .optional(),
  /** Logistic model: Ps = 100 / (1 + exp(-k × (score - midpoint))) */
  logistic: z
    .object({
      k: z.number(),
      midpoint: z.number(),
    })
    .optional(),
  /** Lookup table: piecewise linear interpolation. Must include at least 2 anchors sorted by score ascending. */
  lookup: z
    .array(z.object({ score: z.number(), ps: z.number() }))
    .optional(),
});

export interface PsModelConfig {
  type: PsModelType;
  /** Linear model: Ps = clamp(0,100, slope × score + intercept). OLS fallback: slope=1.2255, intercept=-22.56. */
  linear?: { slope: number; intercept: number };
  /** Logistic model: Ps = 100 / (1 + exp(-k × (score - midpoint))) */
  logistic?: { k: number; midpoint: number };
  /** Lookup table: piecewise linear interpolation. Must include at least 2 anchors sorted by score ascending. */
  lookup?: { score: number; ps: number }[];
}

/** Settings label for a Ps model type. */
export function psModelLabel(type: string): string {
  if (type === 'lookup') return 'Lookup Table (11 points + 2 anchors)';
  if (type === 'linear') return 'Linear';
  return 'Logistic';
}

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
