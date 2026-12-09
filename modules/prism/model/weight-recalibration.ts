/**
 * PRISM weight recalibration — PrismOS-original feedback-loop analysis.
 *
 * IMPORTANT: This is a PrismOS-original synthesis. Cooper has NOT published
 * a weight-recalibration formula. The approach below is a defensible heuristic
 * derived from the principle that a PRISM criterion's weight should reflect
 * how predictive it is of actual post-launch outcomes — but the specific
 * numeric bucketing thresholds, confidence bands, and adjustment factor
 * are PrismOS UX choices, not Cooper-published parameters.
 *
 * Surfaced in the UI as informational suggestions. NEVER auto-applied — the
 * user reviews the suggestion and decides. See `modules/prism/ui/PrismRecalibrationTab.tsx`.
 *
 * Algorithm (per criterion):
 *   1. Sample = projects with `postLaunchReviewComplete === true` AND
 *      `hitRateMet !== undefined` AND ≥1 PRISM evaluation.
 *   2. Bucket by criterion mainScore: high = score ≥ 7, low = score ≤ 4.
 *      (Mid-range 4-7 is excluded from the comparison so the signal is
 *      cleaner. This is a PrismOS UX choice.)
 *   3. Predictive accuracy = highHitRate - lowHitRate. Range [-1, 1].
 *      Positive = high scores predicted hits (criterion is working).
 *      Zero = criterion was uncorrelated with outcome (noise).
 *      Negative = high scores predicted MISSES (criterion is inverted!).
 *   4. Suggested weight = currentWeight × (1 + predictiveAccuracy × 0.5),
 *      clamped to [0.1, 5.0]. The 0.5 adjustment factor is a conservative
 *      smoothing parameter (full adjustment would be too aggressive given
 *      typical small sample sizes).
 *   5. Confidence band based on the smaller of the two bucket sizes:
 *      - high (≥10 in each bucket)
 *      - med  (5-9 in each bucket)
 *      - low  (<5 in either bucket — suggestion may be unreliable)
 *      - insufficient (no high or no low bucket — no suggestion at all)
 */

import { PRISM_CRITERIA } from './prism-criteria';
import type { PrismProject } from '@/modules/projects/model';

/** PrismOS UX choice (not Cooper-published). High-score bucket cutoff. See file header. */
const HIGH_SCORE_THRESHOLD = 7;
/** PrismOS UX choice (not Cooper-published). Low-score bucket cutoff. See file header. */
const LOW_SCORE_THRESHOLD = 4;
/** PrismOS UX choice (not Cooper-published). Conservative smoothing on per-criterion weight delta. See file header. */
const ADJUSTMENT_FACTOR = 0.5;
/** PrismOS UX choice. Floor on suggested weight to prevent zeroing out a criterion on noisy data. */
const WEIGHT_MIN = 0.1;
/** PrismOS UX choice. Ceiling on suggested weight; matches the practical Cooper weight range. */
const WEIGHT_MAX = 5.0;

export type RecalibrationConfidence = 'high' | 'med' | 'low' | 'insufficient';

export interface CriterionRecalibration {
  criterionId: string;
  criterionName: string;
  currentWeight: number;
  /** Suggested weight, or null when sample is insufficient. */
  suggestedWeight: number | null;
  /**
   * Predictive accuracy: highHitRate − lowHitRate. Range [-1, 1].
   * Null when sample is insufficient. Positive = criterion is predictive.
   */
  predictiveAccuracy: number | null;
  /** Total reviewed projects that contributed to either bucket. */
  sampleSize: number;
  /** Number in the high-score bucket (score ≥ 7). */
  highBucketSize: number;
  /** Number in the low-score bucket (score ≤ 4). */
  lowBucketSize: number;
  /** Hit rate in the high bucket (0-1) or null if empty. */
  highHitRate: number | null;
  /** Hit rate in the low bucket (0-1) or null if empty. */
  lowHitRate: number | null;
  confidence: RecalibrationConfidence;
}

export interface RecalibrationResult {
  /** Per-criterion suggestion rows (always 7, one per PRISM criterion). */
  criteria: CriterionRecalibration[];
  /** Total projects that have completed post-launch review with a hit/miss outcome. */
  reviewedProjectCount: number;
  /** True when at least one criterion has a non-insufficient confidence band. */
  hasAnySuggestion: boolean;
}

function latestEvaluation(project: PrismProject) {
  const evals = project.prismEvaluations ?? [];
  if (evals.length === 0) return undefined;
  return evals.reduce((latest, current) =>
    new Date(current.createdAt).getTime() > new Date(latest.createdAt).getTime() ? current : latest,
  );
}

function confidenceFor(highBucket: number, lowBucket: number): RecalibrationConfidence {
  if (highBucket === 0 || lowBucket === 0) return 'insufficient';
  const min = Math.min(highBucket, lowBucket);
  if (min >= 10) return 'high';
  if (min >= 5) return 'med';
  return 'low';
}

function clampWeight(value: number): number {
  return Math.max(WEIGHT_MIN, Math.min(WEIGHT_MAX, value));
}

/**
 * Compute per-criterion weight-recalibration suggestions from post-launch
 * outcomes. Returns informational data; never mutates state.
 */
export function calculateWeightRecalibration(projects: PrismProject[]): RecalibrationResult {
  const reviewed = projects.filter(
    (p) =>
      p.postLaunchReviewComplete === true &&
      typeof p.hitRateMet === 'boolean' &&
      (p.prismEvaluations?.length ?? 0) > 0,
  );

  // Compute latest evaluation per project ONCE — was previously repeated per
  // criterion per project (7×N date-parse + reduce passes for 7 criteria).
  const latestByProject = new Map<string, ReturnType<typeof latestEvaluation>>();
  for (const project of reviewed) {
    latestByProject.set(project.id, latestEvaluation(project));
  }

  const criteria: CriterionRecalibration[] = PRISM_CRITERIA.map((criterion) => {
    let highHit = 0;
    let highTotal = 0;
    let lowHit = 0;
    let lowTotal = 0;

    for (const project of reviewed) {
      const latest = latestByProject.get(project.id);
      const rawScore = latest?.calculations.mainScores[criterion.id];
      if (typeof rawScore !== 'number') continue;
      const score = rawScore;
      const hit = project.hitRateMet === true ? 1 : 0;

      if (score >= HIGH_SCORE_THRESHOLD) {
        highTotal += 1;
        highHit += hit;
      } else if (score <= LOW_SCORE_THRESHOLD) {
        lowTotal += 1;
        lowHit += hit;
      }
    }

    const confidence = confidenceFor(highTotal, lowTotal);
    const sampleSize = highTotal + lowTotal;

    if (confidence === 'insufficient') {
      return {
        criterionId: criterion.id,
        criterionName: criterion.name,
        currentWeight: criterion.weight,
        suggestedWeight: null,
        predictiveAccuracy: null,
        sampleSize,
        highBucketSize: highTotal,
        lowBucketSize: lowTotal,
        highHitRate: highTotal > 0 ? highHit / highTotal : null,
        lowHitRate: lowTotal > 0 ? lowHit / lowTotal : null,
        confidence,
      };
    }

    const highHitRate = highHit / highTotal;
    const lowHitRate = lowHit / lowTotal;
    const predictiveAccuracy = highHitRate - lowHitRate;
    const suggestedWeight = clampWeight(
      criterion.weight * (1 + predictiveAccuracy * ADJUSTMENT_FACTOR),
    );

    return {
      criterionId: criterion.id,
      criterionName: criterion.name,
      currentWeight: criterion.weight,
      suggestedWeight,
      predictiveAccuracy,
      sampleSize,
      highBucketSize: highTotal,
      lowBucketSize: lowTotal,
      highHitRate,
      lowHitRate,
      confidence,
    };
  });

  return {
    criteria,
    reviewedProjectCount: reviewed.length,
    hasAnySuggestion: criteria.some((c) => c.confidence !== 'insufficient'),
  };
}
