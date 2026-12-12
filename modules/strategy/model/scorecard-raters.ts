/**
 * How a scorecard's raters combine, shared by the Value-Based Scorecard (S-09) and SPARK (S-11):
 * the gatekeepers' mean is the paper's average evaluator, a sample SD above 2.0 on the 0-10 scale
 * flags no agreement, and team scores stay hidden until every gatekeeper is done. SPARK publishes
 * no flag of its own; using the VBS rule there is a PrismOS convention.
 *
 * @see Cooper, R.G. & Sommer, A.F. (2023). "Value-Based Strategy-Reward-Win Portfolio Management for
 * New Products." IEEE Engineering Management Review, 51(1).
 */

/** Scores by item id, 0-10; an item not yet scored is absent. */
export type ScorecardScores = Partial<Record<string, number>>;

/** A rater as the scorecards read one. */
export interface ScoringRater {
  role: 'gatekeeper' | 'team';
  scores: ScorecardScores;
}

/** An SD above this on the 0-10 scale means the gatekeepers do not agree (2023). */
export const DISAGREEMENT_SD = 2;

/** How many of `itemIds` have a score. */
export function scoredCount(scores: ScorecardScores, itemIds: readonly string[]): number {
  return itemIds.filter((id) => scores[id] !== undefined).length;
}

/**
 * Each item's mean over the gatekeepers, once every gatekeeper has scored it, so no item averages
 * a different group and a total waits for the whole panel, as PRISM waits for 7 of 7. Team scores
 * are left out.
 *
 * @see Cooper & Sommer (2023), IEEE EMR 51(1).
 */
export function gatekeeperMeans(raters: readonly ScoringRater[], itemIds: readonly string[]): ScorecardScores {
  const gatekeepers = raters.filter((rater) => rater.role === 'gatekeeper');
  const means: ScorecardScores = {};
  if (gatekeepers.length === 0) return means;
  for (const id of itemIds) {
    const scores = gatekeepers.map((rater) => rater.scores[id]);
    if (scores.every((score) => score !== undefined)) {
      means[id] = scores.reduce<number>((sum, score) => sum + score, 0) / scores.length;
    }
  }
  return means;
}

/**
 * The items whose gatekeeper scores spread by more than an SD of 2.0. Sample SD (n − 1), as PRISM's
 * debate zones use; an item needs two scores to spread.
 *
 * @see Cooper & Sommer (2023), IEEE EMR 51(1).
 */
export function disagreements<Id extends string>(raters: readonly ScoringRater[], itemIds: readonly Id[]): Id[] {
  const gatekeepers = raters.filter((rater) => rater.role === 'gatekeeper');
  return itemIds.filter((id) => {
    const scores = gatekeepers.map((rater) => rater.scores[id]).filter((score) => score !== undefined);
    if (scores.length < 2) return false;
    const mean = scores.reduce((sum, score) => sum + score, 0) / scores.length;
    const variance = scores.reduce((sum, score) => sum + (score - mean) ** 2, 0) / (scores.length - 1);
    return Math.sqrt(variance) > DISAGREEMENT_SD;
  });
}

/**
 * Team scores show only once there is a gatekeeper and every gatekeeper has scored every item.
 *
 * @see Cooper & Sommer (2023), IEEE EMR 51(1).
 */
export function teamScoresVisible(raters: readonly ScoringRater[], itemIds: readonly string[]): boolean {
  const gatekeepers = raters.filter((rater) => rater.role === 'gatekeeper');
  return gatekeepers.length > 0 && gatekeepers.every((rater) => scoredCount(rater.scores, itemIds) === itemIds.length);
}
