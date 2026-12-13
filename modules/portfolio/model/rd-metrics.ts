/**
 * R&D portfolio metrics — pure functions, no side effects.
 * All Cooper formulas cite source papers via @see tags.
 */

import type { PrismProject } from '@/modules/projects/model';
import type { GateReviewRecord } from '@/modules/gates/model';
import type { RdMetrics } from './rd-metrics-schema';
import { isActiveProject } from '@/modules/projects/model';

/**
 * Kill rate: fraction of decided projects that were killed.
 * Numerator: killed. Denominator: killed + launched (completed) + active.
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA. §Kill Rate KPI.
 */
export function calculateKillRate(projects: PrismProject[]): number {
  const killed = projects.filter(p => p.status === 'killed').length;
  const launched = projects.filter(p => p.status === 'completed').length;
  const active = projects.filter(isActiveProject).length;
  const total = killed + launched + active;
  return total === 0 ? 0 : killed / total;
}

/**
 * The kill-rate band read as healthy: 30% to 50%, on the whole percent shown. A PrismOS convention
 * (report 17's recommendation); Cooper publishes kill rates per gate, not this portfolio band.
 */
export const KILL_RATE_BAND = { low: 30, high: 50 } as const;

/** Where a kill rate falls against `KILL_RATE_BAND`: one verdict for the tile's tone, icon and hint. */
export function killRateVerdict(killRate: number): 'low' | 'healthy' | 'high' {
  const percent = Math.round(killRate * 100);
  if (percent < KILL_RATE_BAND.low) return 'low';
  if (percent > KILL_RATE_BAND.high) return 'high';
  return 'healthy';
}

/**
 * Hit rate: fraction of post-launch-reviewed projects that met their target.
 * Returns null when no post-launch reviews have been completed.
 *
 * @see Cooper, R.G. (2024). "Winning at New Products." 5th ed. §Performance Metrics.
 */
export function calculateHitRate(projects: PrismProject[]): number | null {
  const reviewed = projects.filter(p => p.postLaunchReviewComplete === true);
  if (reviewed.length === 0) return null;
  const met = reviewed.filter(p => p.hitRateMet === true).length;
  return met / reviewed.length;
}

/**
 * On-time gate rate: the share of gate arrivals on or before their projected date.
 * Arrival at Gate G is the review date of the project's latest Go or Conditional Go at G
 * (PrismOS convention, G-08). A gate the project has not reached counts late once its
 * projected date is before `today`, unless the project is killed or completed; any other
 * gate is skipped. Dates are YYYY-MM-DD. Returns null when no gate counts.
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA. §Schedule Discipline.
 */
export function calculateOnTimeGateRate(
  projects: PrismProject[],
  reviews: readonly GateReviewRecord[],
  today: string,
): number | null {
  let onTime = 0;
  let total = 0;

  for (const project of projects) {
    if (!project.projectedGateDates) continue;

    for (const [gateKey, projectedDate] of Object.entries(project.projectedGateDates)) {
      const gate = parseInt(gateKey, 10);
      if (isNaN(gate) || !projectedDate) continue;

      const arrival = reviews
        .filter((r) => r.projectId === project.id && r.gateNumber === gate && (r.decision === 'go' || r.decision === 'conditional-go'))
        .reduce<string | null>((latest, r) => (latest === null || r.reviewDate > latest ? r.reviewDate : latest), null);

      if (arrival !== null) {
        total++;
        if (arrival <= projectedDate) onTime++;
      } else if (project.gateNumber < gate && isActiveProject(project) && projectedDate < today) {
        total++;
      }
    }
  }

  return total === 0 ? null : onTime / total;
}

/**
 * R&D intensity: R&D spend as a fraction of portfolio revenue.
 * Industry benchmark: 3–5% for industrial goods; 10–15% for pharma/biotech.
 * Returns null when portfolioRevenue is 0 to avoid division by zero.
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA. §R&D Intensity.
 */
export function calculateRdIntensity(
  totalRdSpend: number,
  portfolioRevenue: number
): number | null {
  if (portfolioRevenue === 0) return null;
  return totalRdSpend / portfolioRevenue;
}

/**
 * Median cycle time in days: median duration from project creation to actual launch
 * across all completed projects with an actualLaunchDate.
 * Returns null when no qualifying projects exist.
 *
 * @see Cooper, R.G. (2024). "Winning at New Products." 5th ed. §Cycle Time Metrics.
 */
export function calculateMedianCycleTime(projects: PrismProject[]): number | null {
  const durations = projects
    .filter(p => p.status === 'completed' && p.actualLaunchDate != null)
    .map(p => {
      const start = new Date(p.createdAt).getTime();
      const end = new Date(p.actualLaunchDate!).getTime();
      return (end - start) / (1000 * 60 * 60 * 24);
    })
    .sort((a, b) => a - b);

  if (durations.length === 0) return null;

  const mid = Math.floor(durations.length / 2);
  return durations.length % 2 === 1
    ? durations[mid]!
    : (durations[mid - 1]! + durations[mid]!) / 2;
}

/**
 * Roll-up: compute all R&D portfolio metrics in a single pass.
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
 */
export function calculateRdMetrics(
  projects: PrismProject[],
  portfolioRevenue: number,
  totalRdSpend: number,
  reviews: readonly GateReviewRecord[],
  today: string,
): RdMetrics {
  return {
    killRate: calculateKillRate(projects),
    hitRate: calculateHitRate(projects),
    onTimeGateRate: calculateOnTimeGateRate(projects, reviews, today),
    cycleTime: calculateMedianCycleTime(projects),
    rdIntensity: calculateRdIntensity(totalRdSpend, portfolioRevenue),
    activeCount: projects.filter(isActiveProject).length,
    killedCount: projects.filter(p => p.status === 'killed').length,
    launchedCount: projects.filter(p => p.status === 'completed').length,
  };
}
