/**
 * SPARK (S-11): Cooper's go/kill scorecard for AI-adoption projects. Gatekeepers score seven
 * criteria 0-10, where 10 means strongly agree with the criterion's statement, and the weights
 * turn the scores into a total out of 100. Kept apart from PRISM, which predicts new-product
 * success: an AI-adoption project is scored with SPARK instead.
 *
 * Not adopted: the 2026 variant that checks strategic alignment as a yes/no before scoring the other
 * six (its weights are not published), and any knock-out threshold (a low strategic-alignment score
 * "could terminate the project", with no number given).
 *
 * @see Cooper, R.G. (2025). "Making Go/Kill Decisions for AI in NPD: The SPARK Model." IEEE Engineering
 *   Management Review, 53(5), Table 1.
 */
import { disagreements, gatekeeperMeans, scoredCount, teamScoresVisible, type ScorecardScores, type ScoringRater } from './scorecard-raters';

export const SPARK_CRITERIA = [
  {
    id: 'alignment',
    name: 'Strategic alignment',
    statement: 'Fits the objectives and strategy of the business’s AI initiative',
    weight: 2,
  },
  {
    id: 'impact',
    name: 'Business impact',
    statement: 'High impact and value for product development: economic benefits, productivity, speed',
    weight: 2,
  },
  {
    id: 'feasibility',
    name: 'Technical feasibility',
    statement: 'Mature, reliable technology; the skills to install and test it; a vendor that meets the vetting criteria',
    weight: 1.5,
  },
  {
    id: 'data',
    name: 'Data availability and quality',
    statement: 'Enough high-quality data for training and production',
    weight: 1.5,
  },
  {
    id: 'cost',
    name: 'Cost and resource requirements',
    statement: 'Reasonable costs, with the money and people available',
    weight: 1,
  },
  {
    id: 'implementation',
    name: 'Ease of implementation',
    statement: 'Easy integration, user-friendly software, simple training',
    weight: 1,
  },
  {
    id: 'ethics',
    name: 'Ethical issues, risks and regulatory compliance',
    statement: 'Ethics, privacy, IP security and compliance are clear and manageable',
    weight: 1,
  },
] as const;

export type SparkCriterionId = (typeof SPARK_CRITERIA)[number]['id'];
export const SPARK_ITEM_IDS: readonly SparkCriterionId[] = SPARK_CRITERIA.map((criterion) => criterion.id);

/**
 * 65 out of 100 "typically" marks a positive project. Treating 65 itself as positive is a PrismOS reading.
 *
 * @see Cooper (2025), IEEE EMR 53(5).
 */
export const SPARK_POSITIVE = 65;

/**
 * The SPARK score, Σ weight × score out of 100 (the weights sum to 10). Null until all seven
 * criteria are scored, a PrismOS rule, as PRISM waits for 7 of 7.
 *
 * @see Cooper (2025), IEEE EMR 53(5): "the weights for each Factor are multiplied by the 0–10 scores and
 *   added to get the SPARK project score out of 100".
 */
export function sparkTotal(scores: ScorecardScores): number | null {
  let total = 0;
  for (const criterion of SPARK_CRITERIA) {
    const score = scores[criterion.id];
    if (score === undefined) return null;
    total += criterion.weight * score;
  }
  return total;
}

/** How many of the seven criteria have a score. */
export function sparkScoredCount(scores: ScorecardScores): number {
  return scoredCount(scores, SPARK_ITEM_IDS);
}

/** The average evaluator: each criterion's gatekeeper mean (`gatekeeperMeans`). */
export function sparkGatekeeperMeans(raters: readonly ScoringRater[]): ScorecardScores {
  return gatekeeperMeans(raters, SPARK_ITEM_IDS);
}

/** The criteria the gatekeepers disagree on (`disagreements`; the flag is a PrismOS convention for SPARK). */
export function sparkDisagreements(raters: readonly ScoringRater[]): SparkCriterionId[] {
  return disagreements(raters, SPARK_ITEM_IDS);
}

/** Team scores show once every gatekeeper has scored all seven criteria (`teamScoresVisible`). */
export function sparkTeamScoresVisible(raters: readonly ScoringRater[]): boolean {
  return teamScoresVisible(raters, SPARK_ITEM_IDS);
}

/**
 * Whether a total is positive, read at one decimal as it is shown: 64.96 shows 65.0 and is positive.
 *
 * @see Cooper (2025), IEEE EMR 53(5).
 */
export function sparkPositive(total: number): boolean {
  return Math.round(total * 10) / 10 >= SPARK_POSITIVE;
}
