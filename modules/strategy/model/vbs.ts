/**
 * The Value-Based Scorecard (S-09): ten items in three factors, scored 0-10 by gatekeepers, with the
 * suggested weights of the 2023 paper's Table 2. Kept apart from PRISM: it never feeds Ps, ECV or PI.
 *
 * @see Cooper, R.G. & Sommer, A.F. (2023). "Value-Based Strategy-Reward-Win Portfolio Management for
 * New Products." IEEE Engineering Management Review, 51(1), Table 2.
 */

import { DISAGREEMENT_SD, disagreements, gatekeeperMeans, scoredCount, teamScoresVisible, type ScorecardScores, type ScoringRater } from './scorecard-raters';

export const VBS_FACTORS = [
  {
    id: 'S',
    name: 'Strategy and mission',
    items: [
      { id: 'S1', name: 'Strategic importance', weight: 0.5 },
      { id: 'S2', name: 'Mission importance', weight: 0.5 },
    ],
  },
  {
    id: 'R',
    name: 'Reward vs risk',
    items: [
      { id: 'R1', name: 'NPV at a risk-adjusted rate', weight: 0.5 },
      { id: 'R2', name: 'Productivity index vs the portfolio average', weight: 0.5 },
    ],
  },
  {
    id: 'W',
    name: 'Likelihood of winning',
    // As printed: they sum to 0.999, so all-10 scores total 99.97.
    items: [
      { id: 'W1', name: 'Unique superior product', weight: 0.307 },
      { id: 'W2', name: 'Market attractiveness', weight: 0.234 },
      { id: 'W3', name: 'Leverages core competencies', weight: 0.2 },
      { id: 'W4', name: 'Value in use', weight: 0.136 },
      { id: 'W5', name: 'Familiarity', weight: 0.062 },
      { id: 'W6', name: 'Technical fit and feasibility', weight: 0.06 },
    ],
  },
] as const;

export type VbsFactorId = (typeof VBS_FACTORS)[number]['id'];
export type VbsItemId = (typeof VBS_FACTORS)[number]['items'][number]['id'];
export const VBS_ITEM_IDS: readonly VbsItemId[] = VBS_FACTORS.flatMap((factor) => factor.items.map((item) => item.id));

/** Scores by item id, 0-10; an item not yet scored is absent. */
export type VbsScores = ScorecardScores;

/** A rater as the VBS reads one: the paper's average evaluator is the gatekeepers' mean. */
export type VbsRater = ScoringRater;

/** An SD above this on the 0-10 scale means the gatekeepers do not agree (2023). */
export const VBS_DISAGREEMENT_SD = DISAGREEMENT_SD;

/**
 * A factor's score, Σ weight × item score (0-10), or null until each of its items is scored.
 *
 * @see Cooper & Sommer (2023), IEEE EMR 51(1), Table 2.
 */
export function vbsFactorScore(factorId: VbsFactorId, scores: VbsScores): number | null {
  const factor = VBS_FACTORS.find((f) => f.id === factorId)!;
  let sum = 0;
  for (const item of factor.items) {
    const score = scores[item.id];
    if (score === undefined) return null;
    sum += item.weight * score;
  }
  return sum;
}

/**
 * The project value score, 10 × ∛(S × R × W), out of 100: the factors multiply, so a factor of 0
 * makes the total 0. Null until all ten items are scored (a PrismOS rule, as PRISM waits for 7 of 7).
 *
 * @see Cooper & Sommer (2023), IEEE EMR 51(1): "not a compensatory or additive model".
 */
export function vbsTotal(scores: VbsScores): number | null {
  const factors = VBS_FACTORS.map((factor) => vbsFactorScore(factor.id, scores));
  if (factors.some((score) => score === null)) return null;
  const [s, r, w] = factors as [number, number, number];
  return 10 * Math.cbrt(s * r * w);
}

/**
 * How many of the ten items have a score.
 *
 * @see Cooper & Sommer (2023), IEEE EMR 51(1), Table 2.
 */
export function vbsScoredCount(scores: VbsScores): number {
  return scoredCount(scores, VBS_ITEM_IDS);
}

/**
 * The paper's average evaluator: each item's gatekeeper mean (`gatekeeperMeans`).
 *
 * @see Cooper & Sommer (2023), IEEE EMR 51(1).
 */
export function vbsGatekeeperMeans(raters: readonly VbsRater[]): VbsScores {
  return gatekeeperMeans(raters, VBS_ITEM_IDS);
}

/**
 * The items the gatekeepers disagree on, an SD above 2.0 (`disagreements`).
 *
 * @see Cooper & Sommer (2023), IEEE EMR 51(1).
 */
export function vbsDisagreements(raters: readonly VbsRater[]): VbsItemId[] {
  return disagreements(raters, VBS_ITEM_IDS);
}

/**
 * Team scores show once every gatekeeper has scored all ten items (`teamScoresVisible`).
 *
 * @see Cooper & Sommer (2023), IEEE EMR 51(1).
 */
export function vbsTeamScoresVisible(raters: readonly VbsRater[]): boolean {
  return teamScoresVisible(raters, VBS_ITEM_IDS);
}

export type VbsBand = 'below-60' | '60-65' | '65-plus';

/**
 * The band of a total, read at one decimal as it is shown: below 60, 60 to 65, or 65 or above.
 * Cooper's 2023 case takes 60 as the minimum acceptable, and his 2025 eco-design paper calls
 * "60 or 65" acceptable; the three-way split is a PrismOS convention, and it states no go or kill.
 *
 * @see Cooper, R.G. (2025). "Eco-Stage-Gate: Building Sustainability Into Product Innovation." IEEE EMR 53(5).
 */
export function vbsBand(total: number): VbsBand {
  const shown = Math.round(total * 10) / 10;
  if (shown < 60) return 'below-60';
  if (shown < 65) return '60-65';
  return '65-plus';
}
