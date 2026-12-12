/**
 * The Value-Based Scorecard (S-09): ten items in three factors, scored 0-10 by gatekeepers, with the
 * suggested weights of the 2023 paper's Table 2. Kept apart from PRISM: it never feeds Ps, ECV or PI.
 *
 * @see Cooper, R.G. & Sommer, A.F. (2023). "Value-Based Strategy-Reward-Win Portfolio Management for
 * New Products." IEEE Engineering Management Review, 51(1), Table 2.
 */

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
export type VbsScores = Partial<Record<string, number>>;

/** A rater as the VBS reads one: the paper's average evaluator is the gatekeepers' mean. */
export interface VbsRater {
  role: 'gatekeeper' | 'team';
  scores: VbsScores;
}

/** An SD above this on the 0-10 scale means the gatekeepers do not agree (2023). */
export const VBS_DISAGREEMENT_SD = 2;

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

/** How many of the ten items have a score. */
export function vbsScoredCount(scores: VbsScores): number {
  return VBS_ITEM_IDS.filter((id) => scores[id] !== undefined).length;
}

/**
 * The paper's average evaluator: each item's mean over the gatekeepers, once every gatekeeper has
 * scored it, so no item averages a different group and the total waits for the whole panel, as
 * PRISM waits for 7 of 7. Team scores are left out.
 *
 * @see Cooper & Sommer (2023), IEEE EMR 51(1).
 */
export function vbsGatekeeperMeans(raters: readonly VbsRater[]): VbsScores {
  const gatekeepers = raters.filter((rater) => rater.role === 'gatekeeper');
  const means: VbsScores = {};
  if (gatekeepers.length === 0) return means;
  for (const id of VBS_ITEM_IDS) {
    const scores = gatekeepers.map((rater) => rater.scores[id]);
    if (scores.every((score) => score !== undefined)) {
      means[id] = scores.reduce<number>((sum, score) => sum + score, 0) / scores.length;
    }
  }
  return means;
}

/**
 * The items whose gatekeeper scores spread by more than an SD of 2.0, the paper's sign of no
 * agreement. Sample SD (n − 1), as PRISM's debate zones use; an item needs two scores to spread.
 *
 * @see Cooper & Sommer (2023), IEEE EMR 51(1).
 */
export function vbsDisagreements(raters: readonly VbsRater[]): VbsItemId[] {
  const gatekeepers = raters.filter((rater) => rater.role === 'gatekeeper');
  return VBS_ITEM_IDS.filter((id) => {
    const scores = gatekeepers.map((rater) => rater.scores[id]).filter((score) => score !== undefined);
    if (scores.length < 2) return false;
    const mean = scores.reduce((sum, score) => sum + score, 0) / scores.length;
    const variance = scores.reduce((sum, score) => sum + (score - mean) ** 2, 0) / (scores.length - 1);
    return Math.sqrt(variance) > VBS_DISAGREEMENT_SD;
  });
}

/**
 * Team scores show only once every gatekeeper has scored all ten items, and there is one.
 *
 * @see Cooper & Sommer (2023), IEEE EMR 51(1).
 */
export function vbsTeamScoresVisible(raters: readonly VbsRater[]): boolean {
  const gatekeepers = raters.filter((rater) => rater.role === 'gatekeeper');
  return gatekeepers.length > 0 && gatekeepers.every((rater) => vbsScoredCount(rater.scores) === VBS_ITEM_IDS.length);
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
