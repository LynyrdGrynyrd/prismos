/**
 * PrismOS PRISM calculation engine — pure functions, no side effects.
 *
 * All formulas implement Cooper's PRISM framework as described in:
 * @see Cooper, R.G. (2025). "Predicting New-Product Success."
 *      Research-Technology Management, 68(4).
 * @see Cooper, R.G. (2025). "AI-PRISM: A New Lens for Predicting New Product Success." PDMA kHUB, 28 Feb 2025.
 *
 * CRITICAL: ps is PRISM's estimate of overall success (lives in PrismCalculations.ps). It is not
 * probabilityCommercialSuccess (Pc, given technical success) and not the ECV's Ps = Pc × Pt
 * (probabilityOverallSuccess); both live in ProjectFinancials.
 * Never plug PrismCalculations.ps into an ECV Pc slot — that causes a 2× ECV error.
 *
 * Architecture rule: this file must NEVER import state, UI or React.
 * All functions are pure and fully unit-testable without DOM setup.
 */

import { PRISM_CRITERIA, assertCriterionWeightSum, assertSubFactorWeightSums } from './prism-criteria';
import type { CriterionDefinition } from './prism-criteria';
import type { CriterionScore, PrismRater, PrismRaterScores, PrismCalculations, PrismEvaluationModel, PrismProject } from '@/modules/projects/model';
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
 * 'lookup' — Piecewise linear interpolation between the table's anchors.
 *   This is the DEFAULT, fitted to Cooper's published examples and never checked against outcomes.
 *   Its 11 anchors are 8 points Cooper published in 2025 (3 of them averages) and 3 extrapolated.
 *   Result is clamped to [0, 100].
 *
 * 'linear' — Ps = clamp(0, 100, slope × score + intercept).
 *   Only a stored setting selects it: least squares on report 14's 11 rows, which count three
 *   raters twice, slope=1.2255, intercept=-22.56.
 *   DO NOT use deprecated values slope=1.29, intercept=-27.61 (old AI-PRISM).
 *   @see docs/research/14-ps-reconstruction.md
 *
 * 'logistic' — Ps = 100 / (1 + e^(-k × (score - midpoint))).
 *   Parameters must be supplied in model.logistic. Result clamped to [0, 100].
 *
 * IMPORTANT: Cooper has NOT disclosed the exact Ps conversion algorithm.
 * All three modes are approximations. The UI must display:
 *   "Ps approximation from examples Cooper published (2025), never checked against outcomes.
 *    The exact algorithm was not disclosed."
 *
 * CRITICAL: Ps (output of this function) ≠ Pc (probabilityCommercialSuccess).
 * Never plug the output of calculatePs() into an ECV slot that expects Pc.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4). Figure 2.
 * @see Cooper, R.G. (2025). "AI-PRISM: A New Lens for Predicting New Product Success." PDMA kHUB, 28 Feb 2025. Figure 1.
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
 * A rater counts on a criterion once they have scored all of its sub-factors, so a half-scored
 * criterion is never compared with a whole one. The standard deviation is the sample one (÷(n − 1))
 * and exists only where two or more raters count: `stdDevs` leaves the other criteria out, since a 0
 * would read as agreement.
 *
 * Debate zone: criterion IDs where σ > DEBATE_ZONE_THRESHOLD (1.5).
 * Cooper specifies "high standard deviation items" become the discussion agenda
 * without publishing a numeric threshold. 1.5 is the PrismOS convention.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4).
 *      Group scoring: high-σ criteria become debate agenda items.
 * @see Cooper, R.G. (2025). "AI-PRISM: A New Lens for Predicting New Product Success." PDMA kHUB, 28 Feb 2025.
 */
export function calculateGroupStats(
  raters: PrismRater[],
  raterScores: PrismRaterScores[],
): {
  /** 0 for a criterion no rater has scored. */
  means: Record<string, number>;
  /** Only the criteria two or more raters have scored. */
  stdDevs: Record<string, number>;
  debateZones: string[];
} {
  const means: Record<string, number> = {};
  const stdDevs: Record<string, number> = {};
  const debateZones: string[] = [];
  const scoredBy = new Map(raters.map((rater) => [rater.id, scoredCriteria(raterScores.filter((rs) => rs.raterId === rater.id))]));

  for (const criterion of PRISM_CRITERIA) {
    const scores = raters
      .filter((rater) => scoredBy.get(rater.id)?.includes(criterion))
      .map((rater) => calculateCriterionScore([rater], raterScores, criterion.id));
    const n = scores.length;
    const mean = n === 0 ? 0 : scores.reduce((sum, score) => sum + score, 0) / n;
    means[criterion.id] = mean;
    if (n < 2) continue;

    // Sample standard deviation: sqrt(Σ(x_i - mean)² / (n - 1))
    const sigma = Math.sqrt(scores.reduce((sum, score) => sum + (score - mean) ** 2, 0) / (n - 1));
    stdDevs[criterion.id] = sigma;
    if (sigma > DEBATE_ZONE_THRESHOLD) debateZones.push(criterion.id);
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
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4).
 */
export function scoredCriteria(raterScores: readonly PrismRaterScores[]): CriterionDefinition[] {
  const scored = new Set(
    raterScores.flatMap((rs) => rs.criterionScores.flatMap((cs) => cs.subFactorScores.map((sf) => `${cs.criterionId}/${sf.subFactorId}`))),
  );
  return PRISM_CRITERIA.filter((c) => c.subFactors.every((sf) => scored.has(`${c.id}/${sf.id}`)));
}

/**
 * One rater's scored criteria, and its own total and Ps once all seven are scored (null before).
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4).
 */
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
 * The raters the team's score reads: once anyone's card is complete, the complete ones, so the score is
 * their mean and a card still being filled in moves nothing. Before that, everyone's scores together.
 */
function countedRaters(raters: PrismRater[], raterScores: readonly PrismRaterScores[]): PrismRater[] {
  const complete = raters.filter(
    (rater) => scoredCriteria(raterScores.filter((rs) => rs.raterId === rater.id)).length === PRISM_CRITERIA.length,
  );
  return complete.length > 0 ? complete : raters;
}

/**
 * Orchestrator: compute all PRISM calculations from an evaluation's raters and scores.
 *
 * Human raters only: an AI rater is a second opinion, compared with the team in the
 * AI jury (`ai-jury.ts`), and never changes the project's scores, total, Ps or group
 * stats. A criterion is scored when every one of its sub-factors has a human score.
 * `mainScores` holds scored criteria only, and the total and Ps stay null until all 7
 * are scored (PrismOS rule: a partial scorecard would count each missing sub-factor
 * as 0). Once a rater's card is complete the scores are the mean of the complete cards
 * (`countedRaters`). Group stats cover the criteria two or more human raters have scored.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4).
 * @see Cooper, R.G. (2025). "AI-PRISM: A New Lens for Predicting New Product Success." PDMA kHUB, 28 Feb 2025.
 * @see Cooper, R.G. (2026). "Finding the CORE Truth: How a Consensus of AI Models Sharpens
 *      New-Product Investment Decisions." PDMA kHUB: "Treat AI scores as a second opinion,
 *      not a verdict. Keep human judgment and accountability in the gate decision."
 */
export function calculateAllPrism(
  evaluation: Pick<PrismEvaluationModel, 'raters' | 'raterScores'>,
  psModel: PsModelConfig,
): PrismCalculations {
  const humans = evaluation.raters.filter((r) => r.type === 'human');
  const raters = countedRaters(humans, evaluation.raterScores);
  const counted = new Set(raters.map((r) => r.id));
  const raterScores = evaluation.raterScores.filter((rs) => counted.has(rs.raterId));
  const scored = scoredCriteria(raterScores);

  const mainScores = Object.fromEntries(scored.map((c) => [c.id, calculateCriterionScore(raters, raterScores, c.id)]));
  const totalScore = scored.length === PRISM_CRITERIA.length ? calculateTotalPrismScore(raters, raterScores) : null;
  const ps = totalScore === null ? null : calculatePs(totalScore, psModel);

  const { stdDevs, debateZones } = calculateGroupStats(humans, evaluation.raterScores);

  return {
    mainScores,
    scoredCriteria: scored.length,
    totalScore,
    ps,
    psModel: psModel.type,
    ...(Object.keys(stdDevs).length > 0 && { groupStats: { standardDeviations: stdDevs, debateZones } }),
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
 * The weights are constants, so the unit test that calls this on every CI run
 * (`__tests__/prism-calculator.test.ts`) catches an edit to PRISM_CRITERIA before
 * it ships; a call at startup would add nothing.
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

/** A rater's criterion scores from a flat map of sub-factor scores; a sub-factor absent from the map is left out. */
export function toCriterionScores(scores: Readonly<Record<string, number>>): CriterionScore[] {
  return PRISM_CRITERIA.map((criterion) => ({
    criterionId: criterion.id,
    subFactorScores: criterion.subFactors.flatMap((sf) => {
      const score = scores[sf.id];
      return score === undefined ? [] : [{ subFactorId: sf.id, score }];
    }),
  })).filter((cs) => cs.subFactorScores.length > 0);
}
