/**
 * The Ps model: how a PRISM total score (0-100) converts to Ps, its default, and the debate threshold.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management.
 * @see docs/research/14-ps-reconstruction.md for full Ps model reconstruction analysis.
 */

import * as z from '@/shared/lib/zod';
import { PsModelTypeSchema } from '@/modules/projects/model';

const PsModelShapeSchema = z.object({
  type: PsModelTypeSchema,
  /** Linear model: Ps = clamp(0,100, slope × score + intercept). Only a stored setting selects it; no screen offers it. */
  linear: z
    .object({
      slope: z.number(),
      intercept: z.number(),
    })
    .exactOptional(),
  /** Logistic model: Ps = 100 / (1 + exp(-k × (score - midpoint))) */
  logistic: z
    .object({
      k: z.number(),
      midpoint: z.number(),
    })
    .exactOptional(),
  /** Lookup table: piecewise linear interpolation. Must include at least 2 anchors sorted by score ascending. */
  lookup: z
    .array(z.object({ score: z.number(), ps: z.number() }))
    .exactOptional(),
});

/**
 * A stored Ps model. One missing the parameters its type needs (a lookup without a table, a line
 * without slope and intercept, a logistic curve without k and midpoint) would give every project
 * Ps 0, so it loads as the default model. The fix sits here because every load path (import,
 * browser storage, database, API) parses the portfolio settings through this schema.
 */
export const PsModelConfigSchema = PsModelShapeSchema.transform((model): z.output<typeof PsModelShapeSchema> => {
  const complete =
    (model.type === 'lookup' && (model.lookup?.length ?? 0) > 0) ||
    (model.type === 'linear' && model.linear !== undefined) ||
    (model.type === 'logistic' && model.logistic !== undefined);
  return complete ? model : DEFAULT_PS_MODEL;
});

export type PsModelConfig = z.output<typeof PsModelConfigSchema>;

/** Settings label for a Ps model type. */
export function psModelLabel(type: string): string {
  if (type === 'lookup') return 'Lookup table: 8 published points, 3 extrapolated';
  if (type === 'linear') return 'Linear';
  return 'Logistic';
}

// ---------------------------------------------------------------------------
// DEFAULT_PS_MODEL — lookup table (recommended default)
// ---------------------------------------------------------------------------

/**
 * Default Ps conversion model: piecewise linear interpolation through 8 points Cooper published
 * and 3 extrapolated ones (scores 0, 50 and 100).
 *
 * IMPORTANT: Cooper has NOT disclosed the Ps conversion: Ps comes from "empirically derived
 * algorithms (not shown)" (N13, 2026). This lookup table is an approximation built from
 * score/probability pairs printed in his 2025 figures.
 *
 * UI REQUIREMENT: Always display this disclaimer near any Ps output:
 *   "Ps approximation from examples Cooper published (2025), never checked against outcomes.
 *    The exact algorithm was not disclosed."
 *
 * Points (score → Ps %), sorted by score:
 * - 0 → 5      extrapolated floor
 * - 50 → 35    extrapolated
 * - 68 → 60    published: rater LEC, Project XXX (kHUB, Feb 2025; repeated in RTM 2025)
 * - 72 → 66    published: raters RW and AMB, Project XXX (kHUB, Feb 2025)
 * - 74 → 68    published: Robo-Crop, mean of 4 raters (RTM 2025, Fig. 2)
 * - 76 → 70.6  published: Project XXX, managers' average (kHUB, Feb 2025)
 * - 78.8 → 74  published: Project XXX, AI-PRISM (kHUB, Feb 2025)
 * - 81 → 76    published: rater TAM, Project XXX (kHUB, Feb 2025)
 * - 85 → 82    published: rater TAM, Robo-Crop (RTM 2025, Fig. 2)
 * - 92 → 90    published: rater EJJ, Project XXX (kHUB, Feb 2025)
 * - 100 → 95   extrapolated ceiling
 *
 * The 2025 line: Cooper's ten 2025 AI-PRISM runs on two projects (scores 66.4 to 78.3), with the
 * published mean of Project XXX's runs (78.8 → 74), fit Ps = 1.2125 × score − 21.55 within 0.09
 * points. Points are counted two ways, never mixed: the 17 individual ratings and runs he published
 * in 2025, or those 17 with that mean (18). This table misses none by more than 1.22: RMSE 0.390
 * over 17, 0.379 over 18.
 *
 * The 2026 gap: his two 2026 SmartFlo examples sit 15 to 18 points above it, 71.26 → 80.3%
 * (this table: 64.89%) and 74.88 → 86.7% (69.14%). Two points cannot show the new curve's shape,
 * so the table stays the 2025 conversion (owner decision, 2026-12-09); read Ps as a relative index.
 *
 * The linear alternative, which only a stored setting selects (no screen offers it):
 *   Ps (%) = clamp(0, 100, 1.2255 × score - 22.56)
 *   Least squares on report 14's 11 rows, which count three raters twice (R²=0.9969, RMSE 0.505).
 *   Over the 17 individual 2025 points it has RMSE 0.332, and their own least-squares line is
 *   1.2181 × score − 21.98 (RMSE 0.327); over 18, with the mean, 0.323 and 1.2180 × score − 21.97
 *   (RMSE 0.318). Neither line is a fallback: the table is the model.
 *   @see docs/research/14-ps-reconstruction.md
 *
 * DEPRECATED (DO NOT USE): slope=1.29, intercept=-27.61
 *   These are the old AI-PRISM coefficients. They are less accurate.
 *   The linear alternative is slope=1.2255, intercept=-22.56.
 *
 * @see Cooper, R.G. (2025). "AI-PRISM: A New Lens." PDMA kHUB, 28 Feb 2025.
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management, 68(4).
 * @see Cooper, R.G. (2026). "Winning the New-Product Race to the Market." Product Development Institute, May 2026, Table 7 (N2).
 * @see Cooper, R.G. & Brem, A. (2026). "Reinventing New Product Development with Artificial Intelligence." Product Development Institute, Jun 2026, Table 8 (N3).
 * @see Cooper, R.G. (2026). "Finding the CORE: How an AI Meta-Construct Sharpens New-Product Investment Decisions." Product Development Institute, Oct 2026 (N13).
 * @see docs/research/14-ps-reconstruction.md (addendum: the 2025 line and the 2026 gap)
 * @see docs/research/30-cooper-ai-era-2024-2026.md (N2, N3 and N13 in full)
 */
export const DEFAULT_PS_MODEL: PsModelConfig = {
  type: 'lookup',
  lookup: [
    { score: 0, ps: 5 },       // extrapolated floor
    { score: 50, ps: 35 },     // extrapolated
    { score: 68, ps: 60 },     // published: LEC, Project XXX
    { score: 72, ps: 66 },     // published: RW and AMB, Project XXX
    { score: 74, ps: 68 },     // published: Robo-Crop mean
    { score: 76, ps: 70.6 },   // published: Project XXX managers' average
    { score: 78.8, ps: 74 },   // published: Project XXX AI-PRISM
    { score: 81, ps: 76 },     // published: TAM, Project XXX
    { score: 85, ps: 82 },     // published: TAM, Robo-Crop
    { score: 92, ps: 90 },     // published: EJJ, Project XXX
    { score: 100, ps: 95 },    // extrapolated ceiling
  ],
  /**
   * The linear alternative: least squares on report 14's 11 rows (three raters counted twice).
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

/** Ps bands: a PrismOS convention on the Ps scale, not Cooper's (his gate cut-off is on the PRISM score, 65). */
export const PS_HIGH_FROM = 60;
export const PS_MODERATE_FROM = 40;

export type PsBand = 'high' | 'moderate' | 'low';

/** A Ps's band, read on the whole percent the screens show (AGENTS.md): 59.6 shows 60% and is high, 39.6 shows 40% and is moderate. */
export function psBand(ps: number): PsBand {
  const shown = Math.round(ps);
  if (shown >= PS_HIGH_FROM) return 'high';
  if (shown >= PS_MODERATE_FROM) return 'moderate';
  return 'low';
}
