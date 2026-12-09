/**
 * Portfolio balance score — single 0-1 metric derived from how closely actual
 * strategic-bucket allocations track the configured targets.
 *
 * Wraps `calculateBucketAllocation` from portfolio-analytics.ts and collapses
 * the per-bucket result into one KPI for the Phase 2 NPPM panel.
 *
 * @see Cooper, R.G. (2024). "Strategic Buckets." PDMA — bucket allocation drift
 *      from targets is a leading portfolio-health signal.
 */

import type { PrismProject } from '@/modules/projects/model';
import type { StrategicBucket } from './prism-portfolio';
import { calculateBucketAllocation } from './portfolio-analytics';
import { calculateNpvi } from '@/modules/financials/model';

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

/**
 * Portfolio NPVI wrapper — derives launchedProducts from PrismProject[] and
 * delegates to calculateNpvi.
 *
 * A project counts as "launched" when status === 'completed' AND
 * actualLaunchDate is set. Annual revenue is approximated by the most recent
 * positive cashflow on the project's financials. Projects without positive
 * cashflows contribute 0 revenue but still count as launched (so they don't
 * inflate NPVI).
 *
 * @returns NPVI as decimal 0–1, or null when totalAnnualSales is 0.
 */
export function calculatePortfolioNpvi(
  projects: PrismProject[],
  totalAnnualSales: number,
  lookbackYears = 5,
): number | null {
  const launched = projects
    .filter((p) => p.status === 'completed' && Boolean(p.actualLaunchDate))
    .map((p) => {
      // "Most recent positive cashflow" = highest year with amount > 0.
      // cashFlows is NOT guaranteed sorted by year — scan for the max.
      let annualRevenue = 0;
      let maxYear = -Infinity;
      for (const cf of p.financials.cashFlows ?? []) {
        if (cf.amount > 0 && cf.year > maxYear) {
          maxYear = cf.year;
          annualRevenue = cf.amount;
        }
      }
      return {
        launchDate: p.actualLaunchDate as string,
        annualRevenue,
      };
    });
  return calculateNpvi(launched, totalAnnualSales, lookbackYears);
}
