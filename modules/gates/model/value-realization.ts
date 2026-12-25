import { daysBetween } from '@/modules/projects/model';
import { formatPercent } from '@/shared/lib/format-utils';
import type { Patch } from '@/shared/lib/patch';
import { standingReview, type PostLaunchReview } from './post-launch-review';

/**
 * Calculates variance between actual and projected values.
 * @param actual - Actual value achieved.
 * @param projected - Projected value from the Investment Case.
 * @returns variance (absolute) and variancePercent (relative, null if projected is zero).
 */
function calculateVariance(
  actual: number,
  projected: number,
): { variance: number; variancePercent: number | null } {
  return {
    variance: actual - projected,
    variancePercent: projected === 0 ? null : (actual - projected) / projected,
  };
}

/**
 * Calculates revenue variance between actual and projected values.
 * @see Cooper, R.G. (2017). Winning at New Products, 5th ed. — post-launch review framework.
 * @param actual - Actual revenue achieved.
 * @param projected - Projected revenue from the Investment Case.
 * @returns variance (absolute) and variancePercent (relative, null if projected is zero).
 */
export function calculateRevenueVariance(
  actual: number,
  projected: number,
): { variance: number; variancePercent: number | null } {
  return calculateVariance(actual, projected);
}

/**
 * Calculates cost variance between actual and projected development cost.
 * Positive variance means over budget.
 * @see Cooper, R.G. (2017). Winning at New Products, 5th ed. — post-launch review framework.
 * @param actual - Actual total development cost incurred.
 * @param projected - Projected total cost from the Investment Case.
 * @returns variance (absolute) and variancePercent (relative, null if projected is zero).
 */
export function calculateCostVariance(
  actual: number,
  projected: number,
): { variance: number; variancePercent: number | null } {
  return calculateVariance(actual, projected);
}

/**
 * Calculates schedule variance between actual and target launch dates.
 * Negative daysDelta means the project launched early.
 * @param actualDate - ISO date string of actual launch date.
 * @param targetDate - ISO date string of target launch date.
 * @returns daysDelta (actual minus target in days) and onTime (true if on time or early).
 */
export function calculateTimeVariance(
  actualDate: string,
  targetDate: string,
): { daysDelta: number; onTime: boolean } {
  const daysDelta = daysBetween(targetDate, actualDate);
  return { daysDelta, onTime: daysDelta <= 0 };
}

/** One actual-against-plan result, in words, and whether it is good news. */
export interface LaunchResult {
  label: 'Revenue' | 'Development cost' | 'Launch date';
  text: string;
  good: boolean;
}

const distance = (fraction: number, over: string, under: string) =>
  fraction === 0 ? 'On plan' : `${formatPercent(Math.abs(fraction) * 100)} ${fraction > 0 ? over : under}`;

/**
 * How a launch did against its plan, for each pair entered: more revenue, less cost and an earlier
 * date are good.
 *
 * @see Cooper, R.G. (2017). Winning at New Products, 5th ed. Post-launch review.
 */
export function launchResults(
  review: Patch<
    Pick<
      PostLaunchReview,
      'actualRevenue12m' | 'projectedRevenue12m' | 'actualTotalCost' | 'projectedTotalCost' | 'actualLaunchDate' | 'targetLaunchDate'
    >
  >,
): LaunchResult[] {
  const results: LaunchResult[] = [];
  const { actualRevenue12m, projectedRevenue12m, actualTotalCost, projectedTotalCost, actualLaunchDate, targetLaunchDate } = review;
  if (actualRevenue12m !== undefined && projectedRevenue12m !== undefined) {
    const { variancePercent } = calculateRevenueVariance(actualRevenue12m, projectedRevenue12m);
    if (variancePercent !== null) results.push({ label: 'Revenue', text: distance(variancePercent, 'above plan', 'below plan'), good: variancePercent >= 0 });
  }
  if (actualTotalCost !== undefined && projectedTotalCost !== undefined) {
    const { variancePercent } = calculateCostVariance(actualTotalCost, projectedTotalCost);
    if (variancePercent !== null) results.push({ label: 'Development cost', text: distance(variancePercent, 'over plan', 'under plan'), good: variancePercent <= 0 });
  }
  if (actualLaunchDate && targetLaunchDate) {
    const { daysDelta, onTime } = calculateTimeVariance(actualLaunchDate, targetLaunchDate);
    const days = `${Math.abs(daysDelta)} ${Math.abs(daysDelta) === 1 ? 'day' : 'days'}`;
    results.push({ label: 'Launch date', text: daysDelta === 0 ? 'On time' : `${days} ${daysDelta < 0 ? 'early' : 'late'}`, good: onTime });
  }
  return results;
}

/** How a set of launched projects did against plan, together, and how many of them it counts. */
export interface PooledVariance {
  /** Actual over projected, less 1, on the summed amounts; null when no project has both. */
  variance: number | null;
  projects: number;
}

/**
 * What the reviewed projects earned and cost against plan. Each project counts once, by its standing
 * review (`standingReview`), and the amounts are added before they are compared: a small project that
 * doubled doesn't make up for a large one that halved, as an average of percentages would let it.
 *
 * @see Cooper, R.G. (2017). Winning at New Products, 5th ed. (the post-launch review against the Investment Case).
 */
export function calculatePortfolioRealization(reviews: readonly PostLaunchReview[]): {
  revenue: PooledVariance;
  cost: PooledVariance;
  reviewedProjects: number;
} {
  const standing = [...new Set(reviews.map((review) => review.projectId))].flatMap((projectId) => standingReview(reviews, projectId) ?? []);
  const pool = (actual: 'actualRevenue12m' | 'actualTotalCost', projected: 'projectedRevenue12m' | 'projectedTotalCost'): PooledVariance => {
    const both = standing.flatMap((review) => {
      const [a, p] = [review[actual], review[projected]];
      return a === undefined || p === undefined ? [] : [{ a, p }];
    });
    const { variancePercent } = calculateVariance(
      both.reduce((sum, { a }) => sum + a, 0),
      both.reduce((sum, { p }) => sum + p, 0),
    );
    return { variance: variancePercent, projects: both.length };
  };
  return {
    revenue: pool('actualRevenue12m', 'projectedRevenue12m'),
    cost: pool('actualTotalCost', 'projectedTotalCost'),
    reviewedProjects: standing.length,
  };
}
