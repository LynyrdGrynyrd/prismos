import type { PostLaunchReview } from '@/types/post-launch-review';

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
 * @see Cooper, R.G. (2023). "Winning at New Products." 5th ed. — post-launch review framework.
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
 * @see Cooper, R.G. (2023). "Winning at New Products." 5th ed. — post-launch review framework.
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
  const actual = new Date(actualDate).getTime();
  const target = new Date(targetDate).getTime();
  const MS_PER_DAY = 1000 * 60 * 60 * 24;
  const daysDelta = Math.round((actual - target) / MS_PER_DAY);
  return { daysDelta, onTime: daysDelta <= 0 };
}

/**
 * Aggregates post-launch review data into portfolio-level value realization metrics.
 * Only reviews with both actual and projected revenue/cost values are included in averages.
 * @see Cooper, R.G. (2023). "Winning at New Products." 5th ed. — portfolio hit rate definition.
 * @param reviews - Array of PostLaunchReview records.
 * @returns avgRevenueVariance and avgCostVariance as mean fractional variances (null when no
 *          review has both values: no data is not "on plan"), hitRate as fraction of reviews
 *          meeting financial objectives, and reviewCount.
 */
export function calculatePortfolioRealization(reviews: PostLaunchReview[]): {
  avgRevenueVariance: number | null;
  avgCostVariance: number | null;
  hitRate: number;
  reviewCount: number;
} {
  if (reviews.length === 0) {
    return { avgRevenueVariance: null, avgCostVariance: null, hitRate: 0, reviewCount: 0 };
  }

  const revenuePercents: number[] = [];
  const costPercents: number[] = [];

  for (const review of reviews) {
    if (
      review.actualRevenue12m !== undefined &&
      review.projectedRevenue12m !== undefined
    ) {
      const { variancePercent } = calculateRevenueVariance(
        review.actualRevenue12m,
        review.projectedRevenue12m,
      );
      if (variancePercent !== null) revenuePercents.push(variancePercent);
    }

    if (
      review.actualTotalCost !== undefined &&
      review.projectedTotalCost !== undefined
    ) {
      const { variancePercent } = calculateCostVariance(
        review.actualTotalCost,
        review.projectedTotalCost,
      );
      if (variancePercent !== null) costPercents.push(variancePercent);
    }
  }

  const avg = (values: number[]): number | null =>
    values.length === 0 ? null : values.reduce((sum, v) => sum + v, 0) / values.length;

  const metCount = reviews.filter((r) => r.metFinancialObjectives === true).length;

  return {
    avgRevenueVariance: avg(revenuePercents),
    avgCostVariance: avg(costPercents),
    hitRate: metCount / reviews.length,
    reviewCount: reviews.length,
  };
}
