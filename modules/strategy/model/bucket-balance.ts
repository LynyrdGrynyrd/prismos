/**
 * Portfolio balance score — single 0-1 metric derived from how closely actual
 * strategic-bucket allocations track the configured targets.
 *
 * Wraps `calculateBucketAllocation` from bucket-allocation.ts and collapses
 * the per-bucket result into one KPI for the Phase 2 NPPM panel.
 *
 * @see Cooper, R.G. (2024). "Strategic Buckets." PDMA — bucket allocation drift
 *      from targets is a leading portfolio-health signal.
 */

import type { PrismProject } from '@/modules/projects/model';
import type { StrategicBucket } from './strategic-buckets';
import { calculateBucketAllocation } from './bucket-allocation';

export interface PortfolioBalanceResult {
  /** Score from 0 (worst) to 1 (perfect alignment with target). */
  score: number;
  /** Score formatted as percentage 0-100 for display. */
  scorePercent: number;
  /** Sum of absolute deviations across all buckets (as percentage points, 0-200). */
  totalDeviationPoints: number;
  /** True when there are no configured buckets — score returns null-meaning 1.0. */
  hasBuckets: boolean;
}

/**
 * Compute portfolio balance score.
 *
 * Algorithm: sum |targetPercent - actualPercent| across all buckets, then
 * normalize to 0..1 where 0 = maximum possible deviation (200 percentage
 * points, i.e. one bucket 100% over and another 100% under) and 1 = perfect
 * alignment (zero deviation).
 *
 * Returns score=1 when no buckets are configured (treat as "no signal" rather
 * than "bad" so the KPI card can show a "configure buckets" affordance).
 */
export function calculatePortfolioBalance(
  projects: PrismProject[],
  buckets: StrategicBucket[],
): PortfolioBalanceResult {
  if (buckets.length === 0) {
    return { score: 1, scorePercent: 100, totalDeviationPoints: 0, hasBuckets: false };
  }

  const allocations = calculateBucketAllocation(projects, buckets);
  const totalDeviationPoints = allocations.reduce(
    (sum, a) => sum + Math.abs(a.targetPercent - a.actualPercent),
    0,
  );

  // Max deviation = 200 percentage points (one bucket 100 over, another 100 under)
  const score = Math.max(0, 1 - totalDeviationPoints / 200);
  return {
    score,
    scorePercent: Math.round(score * 100),
    totalDeviationPoints,
    hasBuckets: true,
  };
}
