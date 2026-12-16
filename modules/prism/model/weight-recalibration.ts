/**
 * PRISM weight recalibration — PrismOS-original feedback-loop analysis.
 *
 * IMPORTANT: This is a PrismOS-original synthesis. Cooper has NOT published
 * a weight-recalibration formula. The approach below is a defensible heuristic
 * derived from the principle that a PRISM criterion's weight should reflect
 * how predictive it is of actual post-launch outcomes — but the specific
 * numeric bucketing thresholds, the floor and the adjustment factor are
 * PrismOS UX choices, not Cooper-published parameters.
 *
 * Surfaced in the UI as informational suggestions. NEVER auto-applied — the
 * user reviews the suggestion and decides. See `modules/prism/ui/PrismRecalibrationTab.tsx`.
 *
 * Algorithm (per criterion):
 *   1. Sample = projects with a Final post-launch review verdict (`finalReviewVerdicts`, passed
 *      in: an Initial review resolves nothing) AND a complete current PRISM evaluation.
 *   2. Bucket by criterion mainScore: high = score ≥ 7, low = score ≤ 4.
 *      (Mid-range 4-7 is excluded from the comparison so the signal is
 *      cleaner. This is a PrismOS UX choice.)
 *   3. Only with at least MIN_BUCKET projects in each bucket: predictive accuracy =
 *      highHitRate − lowHitRate, range [-1, 1]. Below that a difference is noise: at 10 a
 *      bucket its 95% interval is still about ±0.44 (handoff block 5 analysis).
 *   4. Raw suggested weight = currentWeight × (1 + predictiveAccuracy × 0.5),
 *      clamped to [0.1, 5.0]. The 0.5 adjustment factor is a conservative
 *      smoothing parameter (full adjustment would be too aggressive given
 *      typical small sample sizes).
 *   5. The suggested weights are scaled so the set sums to 10, as Cooper's PRISM weights do:
 *      a criterion without its own suggestion enters the sum at its current weight and shows
 *      no suggestion.
 */

import { PRISM_CRITERIA } from './prism-criteria';
import { currentEvaluation, isPrismComplete } from '@/modules/projects/model';
import type { PrismProject } from '@/modules/projects/model';

/** PrismOS UX choice (not Cooper-published). High-score bucket cutoff. See file header. */
export const HIGH_SCORE_THRESHOLD = 7;
/** PrismOS UX choice (not Cooper-published). Low-score bucket cutoff. See file header. */
export const LOW_SCORE_THRESHOLD = 4;
/** PrismOS UX choice (not Cooper-published). Conservative smoothing on per-criterion weight delta. See file header. */
export const ADJUSTMENT_FACTOR = 0.5;
/** PrismOS UX choice. Floor on each raw suggestion, before the set is scaled to 10, so noisy data cannot zero a criterion. */
const WEIGHT_MIN = 0.1;
/** PrismOS UX choice. Ceiling on each raw suggestion, before the set is scaled to 10. */
const WEIGHT_MAX = 5.0;
/** PrismOS UX choice. Projects each bucket needs before a criterion gets a difference or a suggestion. */
export const MIN_BUCKET = 10;
/** Cooper's PRISM weights sum to 10.0; suggestions are scaled to the same total. */
export const WEIGHT_TOTAL = 10;

export interface CriterionRecalibration {
  criterionId: string;
  criterionName: string;
  currentWeight: number;
  /** Suggested weight, scaled with the others to sum to 10; null until this criterion has 10 projects a bucket. */
  suggestedWeight: number | null;
  /**
   * Predictive accuracy: highHitRate − lowHitRate. Range [-1, 1].
   * Null until each bucket holds MIN_BUCKET projects. Positive = criterion is predictive.
   */
  predictiveAccuracy: number | null;
  /** Total reviewed projects that contributed to either bucket. */
  sampleSize: number;
  /** Number in the high-score bucket (score ≥ 7). */
  highBucketSize: number;
  /** Number in the low-score bucket (score ≤ 4). */
  lowBucketSize: number;
  /** Projects in the high bucket that met their financial objectives. */
  highHits: number;
  /** Projects in the low bucket that met their financial objectives. */
  lowHits: number;
}

export interface RecalibrationResult {
  /** Per-criterion suggestion rows (always 7, one per PRISM criterion). */
  criteria: CriterionRecalibration[];
  /** Projects with a Final post-launch review verdict and a complete PRISM evaluation. */
  reviewedProjectCount: number;
  /** True when at least one criterion has enough data for a suggestion. */
  hasAnySuggestion: boolean;
}

function clampWeight(value: number): number {
  return Math.max(WEIGHT_MIN, Math.min(WEIGHT_MAX, value));
}

/**
 * Compute per-criterion weight-recalibration suggestions from post-launch outcomes: `verdicts`
 * maps a project id to whether it met its financial objectives at its Final review.
 * Returns informational data; never mutates state.
 */
export function calculateWeightRecalibration(
  projects: readonly PrismProject[],
  verdicts: ReadonlyMap<string, boolean>,
): RecalibrationResult {
  // Projects with a Final review verdict and a complete (7 of 7) current evaluation.
  const reviewed = projects.flatMap((p) => {
    const met = verdicts.get(p.id);
    const calculations = currentEvaluation(p)?.calculations;
    return met !== undefined && calculations && isPrismComplete(calculations) ? [{ met, mainScores: calculations.mainScores }] : [];
  });

  const rows = PRISM_CRITERIA.map((criterion) => {
    let highHits = 0;
    let highBucketSize = 0;
    let lowHits = 0;
    let lowBucketSize = 0;

    for (const project of reviewed) {
      const score = project.mainScores[criterion.id];
      if (score === undefined) continue;
      const hit = project.met ? 1 : 0;

      if (score >= HIGH_SCORE_THRESHOLD) {
        highBucketSize += 1;
        highHits += hit;
      } else if (score <= LOW_SCORE_THRESHOLD) {
        lowBucketSize += 1;
        lowHits += hit;
      }
    }

    const enough = highBucketSize >= MIN_BUCKET && lowBucketSize >= MIN_BUCKET;
    const predictiveAccuracy = enough ? highHits / highBucketSize - lowHits / lowBucketSize : null;
    const raw = predictiveAccuracy === null ? criterion.weight : clampWeight(criterion.weight * (1 + predictiveAccuracy * ADJUSTMENT_FACTOR));

    return {
      row: {
        criterionId: criterion.id,
        criterionName: criterion.name,
        currentWeight: criterion.weight,
        predictiveAccuracy,
        sampleSize: highBucketSize + lowBucketSize,
        highBucketSize,
        lowBucketSize,
        highHits,
        lowHits,
      },
      raw,
    };
  });

  const hasAnySuggestion = rows.some(({ row }) => row.predictiveAccuracy !== null);
  const scale = WEIGHT_TOTAL / rows.reduce((sum, { raw }) => sum + raw, 0);
  return {
    criteria: rows.map(({ row, raw }) => ({ ...row, suggestedWeight: row.predictiveAccuracy === null ? null : raw * scale })),
    reviewedProjectCount: reviewed.length,
    hasAnySuggestion,
  };
}
