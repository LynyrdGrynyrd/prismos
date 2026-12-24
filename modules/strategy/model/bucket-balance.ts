/**
 * Pipeline Balance: one 0-1 score for how closely each strategic bucket's
 * share of resources remaining tracks its target. The score is a PrismOS
 * convention; Cooper names bucket drift from target as a portfolio signal but
 * gives no single score, and so no mark to hold one against.
 *
 * @see Cooper, R.G., Edgett, S.J. & Kleinschmidt, E.J. (2001). Portfolio Management for New Products, Ch. 3.
 */

import type { PrismProject } from '@/modules/projects/model';
import type { StrategicBucket } from './strategic-buckets';
import { calculateBucketAllocation } from './bucket-allocation';

export interface PortfolioBalanceResult {
  /** Score from 0 (worst) to 1 (every share on target). */
  score: number;
  /** Score as a whole percentage, for display. */
  scorePercent: number;
  /** Sum of absolute deviations across all buckets (percentage points, 0-200). */
  totalDeviationPoints: number;
  /** The projects whose resources the shares count. */
  projectCount: number;
}

/**
 * Sum |target − actual| across buckets and map it to 0..1, where 200 points
 * (one bucket 100 over, another 100 under) is 0. Null when no buckets are
 * configured or no counted project has resources remaining: there is nothing
 * to score, so the tile is hidden.
 */
export function calculatePortfolioBalance(
  projects: PrismProject[],
  buckets: StrategicBucket[],
): PortfolioBalanceResult | null {
  if (buckets.length === 0) return null;
  const allocation = calculateBucketAllocation(projects, buckets);
  let totalDeviationPoints = 0;
  for (const bucket of allocation.buckets) {
    if (bucket.actualPercent === null) return null;
    totalDeviationPoints += Math.abs(bucket.targetPercent - bucket.actualPercent);
  }
  const score = Math.max(0, 1 - totalDeviationPoints / 200);
  const projectCount = allocation.buckets.reduce((sum, bucket) => sum + bucket.projectCount, 0);
  return { score, scorePercent: Math.round(score * 100), totalDeviationPoints, projectCount };
}
