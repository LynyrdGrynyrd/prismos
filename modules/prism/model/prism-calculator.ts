/**
 * PrismOS PRISM calculation engine — pure functions, no side effects.
 *
 * All formulas implement Cooper's PRISM framework as described in:
 * @see Cooper, R.G. (2025). "Predicting New-Product Success."
 *      Research-Technology Management, 68(4).
 * @see Cooper, R.G. (2024/2025). "AI-PRISM." PDMA kHUB.
 *
 * CRITICAL: ps (probability of success) ≠ probabilityCommercialSuccess (Pc).
 * - ps = Pc × Pt = output of PRISM scoring (lives in PrismCalculations.ps)
 * - Pc = probability of commercial success given technical success (lives in ProjectFinancials)
 * Never plug PrismCalculations.ps into an ECV Pc slot — that causes a 2× ECV error.
 *
 * Architecture rule: this file must NEVER import state, UI or React.
 * All functions are pure and fully unit-testable without DOM setup.
 */

import { PRISM_CRITERIA, assertCriterionWeightSum, assertSubFactorWeightSums } from './prism-criteria';
import type { CriterionDefinition } from './prism-criteria';
import type { PrismRater, PrismRaterScores, PrismCalculations, PrismEvaluationModel, PrismProject } from '@/modules/projects/model';
import type { PsModelConfig } from './ps-model';
import { DEBATE_ZONE_THRESHOLD } from './ps-model';

// ---------------------------------------------------------------------------
// Internal helper: resolve rater scores by raterId
// ---------------------------------------------------------------------------

/**
 * Index PrismRaterScores by raterId for O(1) lookup during calculation.
 *
 * Raters without matching score records are silently skipped (treated as
 * not-yet-scored). This allows partial saves without crashing calculations.
 */
function getRaterScoreMap(raterScores: PrismRaterScores[]): Map<string, PrismRaterScores> {
  const map = new Map<string, PrismRaterScores>();
  for (const rs of raterScores) {
    map.set(rs.raterId, rs);
  }
  return map;
}

// ---------------------------------------------------------------------------
// 1. calculateSubFactorAverage
// ---------------------------------------------------------------------------

/**
 * Average a sub-factor's raw score (0-10) across all raters who have scored it.
 *
 * Formula: mean(score_i) for all raters i who have a record for this sub-factor.
 *
 * Edge cases:
 * - Zero raters → returns 0.
 * - Rater has no record for this criterion/sub-factor → that rater is skipped
 *   (not counted in the denominator). This prevents a missed criterion from
 *   dragging all averages toward zero.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4).
 */
export function calculateSubFactorAverage(
  raters: PrismRater[],
  raterScores: PrismRaterScores[],
  criterionId: string,
  subFactorId: string,
): number {
  if (raters.length === 0) return 0;

  const scoreMap = getRaterScoreMap(raterScores);
  let total = 0;
  let count = 0;

  for (const rater of raters) {
    const rs = scoreMap.get(rater.id);
    if (!rs) continue;

    const criterion = rs.criterionScores.find((cs) => cs.criterionId === criterionId);
    if (!criterion) continue;

    const sfScore = criterion.subFactorScores.find((sf) => sf.subFactorId === subFactorId);
    if (!sfScore) continue;

    total += sfScore.score;
    count++;
  }

  return count === 0 ? 0 : total / count;
}

// ---------------------------------------------------------------------------
// 2. calculateCriterionScore
// ---------------------------------------------------------------------------

/**
 * Weighted average of sub-factor scores for one criterion (result: 0-10).
 *
 * Formula: Σ(subScore_j × subWeight_j) / Σ(subWeight_j)
 *
 * Sub-factor weights are read from PRISM_CRITERIA (never hardcoded).
 * The denominator uses the actual weight sum (not an assumed 10), so the
 * function degrades gracefully if weights are later adjusted.
 *
 * Edge cases:
 * - Unknown criterionId → returns 0 (no criterion found in PRISM_CRITERIA).
 * - Zero raters → all sub-factor averages are 0 → criterion score is 0.
 * - All sub-factor weights are 0 → returns 0 (avoids divide-by-zero).
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4).
 *      Figure 1: criterion score = weighted mean of sub-factor scores.
 */
export function calculateCriterionScore(
  raters: PrismRater[],
  raterScores: PrismRaterScores[],
  criterionId: string,
): number {
  const criterion: CriterionDefinition | undefined = PRISM_CRITERIA.find(
    (c) => c.id === criterionId,
  );
  if (!criterion) return 0;

  let weightedSum = 0;
  let totalWeight = 0;

  for (const sf of criterion.subFactors) {
    const avg = calculateSubFactorAverage(raters, raterScores, criterionId, sf.id);
    weightedSum += avg * sf.weight;
    totalWeight += sf.weight;
  }

  return totalWeight === 0 ? 0 : weightedSum / totalWeight;
}

// ---------------------------------------------------------------------------
// 3. calculateTotalPrismScore
// ---------------------------------------------------------------------------

/**
 * Total PRISM score (0-100) — weighted sum of criterion scores.
 *
 * Formula: Σ(criterionScore_i × criterionWeight_i) for all 7 criteria.
 *
 * Note on scale:
 * - Each criterion score is 0-10 (from calculateCriterionScore).
 * - Criterion weights sum to 10.
 * - Therefore the maximum total is 10 × 10 = 100 — aligning with Cooper's
 *   published 0-100 scale without any normalization step.
 *
 * Edge cases:
 * - Zero raters → all criterion scores are 0 → total is 0.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4).
 *      The total weighted score is the input to the Ps conversion function.
 */
export function calculateTotalPrismScore(
  raters: PrismRater[],
  raterScores: PrismRaterScores[],
): number {
  let total = 0;

  for (const criterion of PRISM_CRITERIA) {
    const criterionScore = calculateCriterionScore(raters, raterScores, criterion.id);
    total += criterionScore * criterion.weight;
  }

  return total;
}

// ---------------------------------------------------------------------------
// 4. calculatePs
// ---------------------------------------------------------------------------

/**
 * Convert a PRISM total score (0-100) to Ps — probability of overall success (0-100%).
 *
 * Three modes, selected by model.type:
 *
 * 'lookup' — Piecewise linear interpolation between calibration anchors.
 *   This is the DEFAULT and most faithful to Cooper's published validation data.
 *   The lookup table contains 11 anchors derived from figures in Cooper (2024/2025).
 *   Result is clamped to [0, 100].
 *
 * 'linear' — Ps = clamp(0, 100, slope × score + intercept).
 *   OLS best fit on 11 direct published observations: slope=1.2255, intercept=-22.56.
 *   DO NOT use deprecated values slope=1.29, intercept=-27.61 (old AI-PRISM).
 *   @see docs/research/14-ps-reconstruction.md
 *
 * 'logistic' — Ps = 100 / (1 + e^(-k × (score - midpoint))).
 *   Parameters must be supplied in model.logistic. Result clamped to [0, 100].
 *
 * IMPORTANT: Cooper has NOT disclosed the exact Ps conversion algorithm.
 * All three modes are approximations. The UI must display:
 *   "Ps approximation based on published validation data (Cooper, 2025).
 *    The exact algorithm was not disclosed."
 *
 * CRITICAL: Ps (output of this function) ≠ Pc (probabilityCommercialSuccess).
 * Never plug the output of calculatePs() into an ECV slot that expects Pc.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4). Figure 2.
 * @see Cooper, R.G. (2024). "AI-PRISM." PDMA kHUB. Figure 1.
 * @see docs/research/14-ps-reconstruction.md
 * @see docs/research/sources/cooper-2025-rtm-prism-validation.md
 * @see docs/research/sources/cooper-2024-ai-npd-rtm.md
 */
export function calculatePs(prismScore: number, model: PsModelConfig): number {
  let raw: number;

  if (model.type === 'lookup') {
    const table = model.lookup;
    if (!table || table.length === 0) {
      // No table provided — fall through to 0 (edge case; should not happen in production)
      return 0;
    }

    // Sort ascending by score just in case the table arrives out of order
    const sorted = [...table].sort((a, b) => a.score - b.score);

    // Clamp score to [min, max] of the table before interpolation
    // Non-empty (checked above), so the first and last entries exist.
    const minEntry = sorted[0]!;
    const maxEntry = sorted[sorted.length - 1]!;

    if (prismScore <= minEntry.score) {
      raw = minEntry.ps;
    } else if (prismScore >= maxEntry.score) {
      raw = maxEntry.ps;
    } else {
      // Binary-search for the surrounding bracket [lo, hi]
      let lo = 0;
      let hi = sorted.length - 1;
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2);
        if (sorted[mid]!.score <= prismScore) {
          lo = mid;
        } else {
          hi = mid;
        }
      }
      // Linear interpolation between sorted[lo] and sorted[hi]
      const loEntry = sorted[lo]!;
      const hiEntry = sorted[hi]!;
      const t = (prismScore - loEntry.score) / (hiEntry.score - loEntry.score);
      raw = loEntry.ps + t * (hiEntry.ps - loEntry.ps);
    }
  } else if (model.type === 'linear') {
    if (!model.linear) return 0;
    // Ps = slope × score + intercept, clamped to [0, 100]
    raw = model.linear.slope * prismScore + model.linear.intercept;
  } else {
    // model.type === 'logistic'
    if (!model.logistic) return 0;
    const { k, midpoint } = model.logistic;
    // Logistic: 100 / (1 + e^(-k × (score - midpoint)))
    raw = 100 / (1 + Math.exp(-k * (prismScore - midpoint)));
  }

  // Always clamp to [0, 100] regardless of model
  return Math.max(0, Math.min(100, raw));
}

// ---------------------------------------------------------------------------
// 5. calculateGroupStats
// ---------------------------------------------------------------------------

/**
 * Per-criterion group statistics: mean, standard deviation, and debate zones.
 *
 * Standard deviation uses population std dev (÷N) when N=1 (result: 0) and
 * sample std dev (÷(N-1)) when N≥2. Single-rater sessions always return σ=0
 * for all criteria — no debate zones are raised.
 *
 * Debate zone: criterion IDs where σ > DEBATE_ZONE_THRESHOLD (1.5).
 * Cooper specifies "high standard deviation items" become the discussion agenda
 * without publishing a numeric threshold. 1.5 is the PrismOS convention.
 *
 * Edge cases:
 * - Zero raters → all means=0, all stdDevs=0, no debate zones.
 * - Single rater → all stdDevs=0, no debate zones.
 * - Rater has no scores for a criterion → that rater is excluded from that
 *   criterion's stats (counted only when a score record exists).
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4).
 *      Group scoring: high-σ criteria become debate agenda items.
 * @see Cooper, R.G. (2024). "AI-PRISM." PDMA kHUB.
 */
export function calculateGroupStats(
  raters: PrismRater[],
  raterScores: PrismRaterScores[],
): {
  means: Record<string, number>;
  stdDevs: Record<string, number>;
  debateZones: string[];
};

/**
 * Calculate group scoring statistics for comparing multiple raters' PRISM scores.
 * Used for Human vs AI comparison and debate zone detection.
 *
 * This overload accepts pre-computed per-rater criterion scores as plain records,
 * avoiding the need to reconstruct PrismRater/PrismRaterScores objects when the
 * caller already holds flat score maps (e.g. AI vs human comparison pipelines).
 *
 * Mean and population standard deviation are computed per criterion across all
 * raters who have a score entry for that criterion. A criterion is flagged as a
 * debate zone when σ > DEBATE_ZONE_THRESHOLD (1.5).
 *
 * Edge cases:
 * - Zero raters → all means=0, all stdDevs=0, no debate zones.
 * - Single rater → all stdDevs=0, no debate zones.
 * - Rater missing a criterionId key → excluded from that criterion's stats.
 *
 * NOTE: The σ > 1.5 debate zone threshold is a UX design choice, not a
 * Cooper-derived parameter.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4).
 */
export function calculateGroupStats(
  raterScores: Array<Record<string, number>>,
  criteriaIds: string[],
): {
  meanByCriterion: Record<string, number>;
  stdDevByCriterion: Record<string, number>;
  debateZones: string[];
};

export function calculateGroupStats(
  ratersOrRaterScores: PrismRater[] | Array<Record<string, number>>,
  raterScoresOrCriteriaIds: PrismRaterScores[] | string[],
): {
  means: Record<string, number>;
  stdDevs: Record<string, number>;
  debateZones: string[];
} | {
  meanByCriterion: Record<string, number>;
  stdDevByCriterion: Record<string, number>;
  debateZones: string[];
} {
  // Dispatch: second arg is string[] (flat overload) or PrismRaterScores[] (original).
  // When both are empty, treat as original overload (returns all-zero means/stdDevs
  // keyed by PRISM_CRITERIA — same result either way for the empty case).
  const isFlat = raterScoresOrCriteriaIds.length > 0 && typeof raterScoresOrCriteriaIds[0] === 'string';
  if (isFlat) {
    const raterScores = ratersOrRaterScores as Array<Record<string, number>>;
    const criteriaIds = raterScoresOrCriteriaIds as string[];

    const meanByCriterion: Record<string, number> = {};
    const stdDevByCriterion: Record<string, number> = {};
    const debateZones: string[] = [];

    for (const criterionId of criteriaIds) {
      const scores = raterScores
        .filter((r) => criterionId in r)
        .map((r) => r[criterionId] as number);

      const n = scores.length;
      if (n === 0) {
        meanByCriterion[criterionId] = 0;
        stdDevByCriterion[criterionId] = 0;
        continue;
      }

      const mean = scores.reduce((acc, v) => acc + v, 0) / n;
      meanByCriterion[criterionId] = mean;

      if (n < 2) {
        stdDevByCriterion[criterionId] = 0;
        continue;
      }

      const variance = scores.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (n - 1);
      const sigma = Math.sqrt(variance);
      stdDevByCriterion[criterionId] = sigma;

      if (sigma > DEBATE_ZONE_THRESHOLD) {
        debateZones.push(criterionId);
      }
    }

    return { meanByCriterion, stdDevByCriterion, debateZones };
  }

  // Original overload: PrismRater[] + PrismRaterScores[]
  const raters = ratersOrRaterScores as PrismRater[];
  const raterScores = raterScoresOrCriteriaIds as PrismRaterScores[];

  const means: Record<string, number> = {};
  const stdDevs: Record<string, number> = {};
  const debateZones: string[] = [];

  if (raters.length === 0) {
    for (const c of PRISM_CRITERIA) {
      means[c.id] = 0;
      stdDevs[c.id] = 0;
    }
    return { means, stdDevs, debateZones };
  }

  const scoreMap = getRaterScoreMap(raterScores);

  for (const criterion of PRISM_CRITERIA) {
    // Collect per-rater criterion scores (only raters who have scores)
    const perRaterScores: number[] = [];

    for (const rater of raters) {
      const rs = scoreMap.get(rater.id);
      if (!rs) continue;

      const cs = rs.criterionScores.find((c) => c.criterionId === criterion.id);
      if (!cs) continue;

      // Criterion score for this rater: weighted average of sub-factors
      // We compute it inline to avoid re-fetching the scoreMap per sub-factor
      let weightedSum = 0;
      let totalWeight = 0;
      for (const sf of criterion.subFactors) {
        const sfScore = cs.subFactorScores.find((s) => s.subFactorId === sf.id);
        if (sfScore) {
          weightedSum += sfScore.score * sf.weight;
          totalWeight += sf.weight;
        }
      }
      const cScore = totalWeight > 0 ? weightedSum / totalWeight : 0;
      perRaterScores.push(cScore);
    }

    const n = perRaterScores.length;

    if (n === 0) {
      means[criterion.id] = 0;
      stdDevs[criterion.id] = 0;
      continue;
    }

    const mean = perRaterScores.reduce((acc, v) => acc + v, 0) / n;
    means[criterion.id] = mean;

    if (n < 2) {
      // Single rater: σ = 0 by definition (no inter-rater disagreement possible)
      stdDevs[criterion.id] = 0;
      continue;
    }

    // Sample standard deviation: sqrt(Σ(x_i - mean)² / (n - 1))
    const variance =
      perRaterScores.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (n - 1);
    const sigma = Math.sqrt(variance);
    stdDevs[criterion.id] = sigma;

    if (sigma > DEBATE_ZONE_THRESHOLD) {
      debateZones.push(criterion.id);
    }
  }

  return { means, stdDevs, debateZones };
}

// ---------------------------------------------------------------------------
// 6. calculateImpact
// ---------------------------------------------------------------------------

/**
 * Impact contribution of a criterion to the total PRISM score.
 *
 * Formula: Impact = (criterionScore - 5) × criterionWeight. PrismOS convention:
 * Cooper's Figure 2 shows a strengths/weaknesses profile, but no source gives this
 * formula. Impacts sum to total − 50.
 *
 * A score of 5 is the neutral midpoint on the 0-10 scale.
 * Positive impact → criterion is a strength (score > 5).
 * Negative impact → criterion is a weakness (score < 5).
 * Zero → criterion is exactly at the midpoint; no net contribution.
 *
 * Used for the strengths/weaknesses waterfall chart (Cooper Figure 2 concept):
 * sort by impact to reveal which criteria drive the total score up or down.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4).
 *      Figure 2: strengths/weaknesses profile from criterion scores.
 */
export function calculateImpact(criterionScore: number, criterionWeight: number): number {
  // (score - neutral_midpoint) × weight
  return (criterionScore - 5) * criterionWeight;
}

export interface CriterionImpact {
  id: string;
  name: string;
  score: number;
  weight: number;
  impact: number;
}

/**
 * Every criterion's impact, highest first, with the biggest strengths (all
 * criteria tied at the top positive impact) and biggest weaknesses (tied at the
 * bottom negative impact). An unscored criterion counts as 0. Impact is rounded
 * to 2 places, so near-equal impacts tie as they read. Every strengths surface
 * (project card, one-pager, ImpactChart) ranks with this; the impact formula is a
 * PrismOS convention (see calculateImpact).
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4). Figure 2.
 */
export function rankCriteriaByImpact(mainScores: Record<string, number>): {
  rows: CriterionImpact[];
  strengths: CriterionImpact[];
  weaknesses: CriterionImpact[];
} {
  const rows = PRISM_CRITERIA.map((c) => {
    const score = mainScores[c.id] ?? 0;
    return { id: c.id, name: c.name, score, weight: c.weight, impact: Number(calculateImpact(score, c.weight).toFixed(2)) };
  }).sort((a, b) => b.impact - a.impact);
  const top = rows[0]?.impact ?? 0;
  const bottom = rows.at(-1)?.impact ?? 0;
  return {
    rows,
    strengths: top > 0 ? rows.filter((r) => r.impact === top) : [],
    weaknesses: bottom < 0 ? rows.filter((r) => r.impact === bottom) : [],
  };
}

/**
 * The criteria whose every sub-factor has a score in `raterScores`: a group's, one rater's or one
 * run's. PRISM shows no total or Ps until this is all seven (7 of 7, P-02).
 */
export function scoredCriteria(raterScores: readonly PrismRaterScores[]): CriterionDefinition[] {
  const scored = new Set(
    raterScores.flatMap((rs) => rs.criterionScores.flatMap((cs) => cs.subFactorScores.map((sf) => `${cs.criterionId}/${sf.subFactorId}`))),
  );
  return PRISM_CRITERIA.filter((c) => c.subFactors.every((sf) => scored.has(`${c.id}/${sf.id}`)));
}

/** One rater's scored criteria, and its own total and Ps once all seven are scored (null before). */
export function raterResult(
  rater: PrismRater,
  raterScores: readonly PrismRaterScores[],
  psModel: PsModelConfig,
): { scored: CriterionDefinition[] } & ({ total: number; ps: number } | { total: null; ps: null }) {
  const own = raterScores.filter((rs) => rs.raterId === rater.id);
  const scored = scoredCriteria(own);
  if (scored.length < PRISM_CRITERIA.length) return { scored, total: null, ps: null };
  const total = calculateTotalPrismScore([rater], own);
  return { scored, total, ps: calculatePs(total, psModel) };
}

// ---------------------------------------------------------------------------
// 7. calculateAllPrism
// ---------------------------------------------------------------------------

/**
 * Orchestrator: compute all PRISM calculations from an evaluation's raters and scores.
 *
 * Human raters only: an AI rater is a second opinion, compared with the team in the
 * AI jury (`ai-jury.ts`), and never changes the project's scores, total, Ps or group
 * stats. A criterion is scored when every one of its sub-factors has a human score.
 * `mainScores` holds scored criteria only, and the total and Ps stay null until all 7
 * are scored (PrismOS rule: a partial scorecard would count each missing sub-factor
 * as 0). Group stats need 2+ human raters and cover scored criteria only.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4).
 * @see Cooper, R.G. (2024). "AI-PRISM." PDMA kHUB.
 * @see Cooper, R.G. (2026). "Finding the CORE Truth: How a Consensus of AI Models Sharpens
 *      New-Product Investment Decisions." PDMA kHUB: "Treat AI scores as a second opinion,
 *      not a verdict. Keep human judgment and accountability in the gate decision."
 */
export function calculateAllPrism(
  evaluation: Pick<PrismEvaluationModel, 'raters' | 'raterScores'>,
  psModel: PsModelConfig,
): PrismCalculations {
  const raters = evaluation.raters.filter((r) => r.type === 'human');
  const humanIds = new Set(raters.map((r) => r.id));
  const raterScores = evaluation.raterScores.filter((rs) => humanIds.has(rs.raterId));
  const scored = scoredCriteria(raterScores);

  const mainScores = Object.fromEntries(scored.map((c) => [c.id, calculateCriterionScore(raters, raterScores, c.id)]));
  const totalScore = scored.length === PRISM_CRITERIA.length ? calculateTotalPrismScore(raters, raterScores) : null;
  const ps = totalScore === null ? null : calculatePs(totalScore, psModel);

  let groupStats: PrismCalculations['groupStats'];
  if (humanIds.size >= 2) {
    const { stdDevs, debateZones } = calculateGroupStats(raters, raterScores);
    groupStats = {
      standardDeviations: Object.fromEntries(scored.map((c) => [c.id, stdDevs[c.id] ?? 0])),
      debateZones: debateZones.filter((id) => id in mainScores),
    };
  }

  return {
    mainScores,
    scoredCriteria: scored.length,
    totalScore,
    ps,
    psModel: psModel.type,
    ...(groupStats && { groupStats }),
  };
}

/**
 * The projects with every PRISM evaluation's results re-derived under `psModel`.
 * Stored results go stale when the scoring rule or the Ps model changes, so they
 * are re-derived after a load, an import and a Ps model change.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4).
 */
export function rederivePrismResults(projects: PrismProject[], psModel: PsModelConfig): PrismProject[] {
  return projects.map((project) => ({
    ...project,
    prismEvaluations: project.prismEvaluations.map((evaluation) => ({
      ...evaluation,
      calculations: calculateAllPrism(evaluation, psModel),
    })),
  }));
}

// ---------------------------------------------------------------------------
// 8. assertWeightIntegrity
// ---------------------------------------------------------------------------

/**
 * Runtime assertion: verify that PRISM_CRITERIA weights are internally consistent.
 *
 * Checks:
 * 1. All criterion weights sum to exactly 10.0 (±0.001 floating-point tolerance).
 * 2. For each criterion, all sub-factor weights sum to exactly 10.0 (±0.001).
 *
 * Throws an Error if either check fails, with a descriptive message identifying
 * which criterion or sub-factor sum is wrong.
 *
 * Call this once at application startup (e.g., in StoreProvider or a top-level
 * invariant check) to catch accidental edits to PRISM_CRITERIA early.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4).
 *      PA(2.8)+MA(1.8)+LMS(1.4)+LTS(1.4)+CNL(1.4)+TF(0.8)+EF(0.4) = 10.0
 */
export function assertWeightIntegrity(): void {
  // Check criterion weight sum
  if (!assertCriterionWeightSum(PRISM_CRITERIA)) {
    const actual = PRISM_CRITERIA.reduce((acc, c) => acc + c.weight, 0);
    throw new Error(
      `PRISM weight integrity violation: criterion weights sum to ${actual.toFixed(4)}, expected 10.0. ` +
        `Check PRISM_CRITERIA in modules/prism/model/prism-criteria.ts.`,
    );
  }

  // Check each criterion's sub-factor weight sum
  if (!assertSubFactorWeightSums(PRISM_CRITERIA)) {
    for (const criterion of PRISM_CRITERIA) {
      const sum = criterion.subFactors.reduce((acc, sf) => acc + sf.weight, 0);
      if (Math.abs(sum - 10.0) >= 0.001) {
        throw new Error(
          `PRISM weight integrity violation: criterion "${criterion.id}" (${criterion.name}) ` +
            `sub-factor weights sum to ${sum.toFixed(4)}, expected 10.0. ` +
            `Check subFactors in modules/prism/model/prism-criteria.ts.`,
        );
      }
    }
  }
}
