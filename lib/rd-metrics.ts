/**
 * R&D portfolio metrics — pure functions, no side effects.
 * All Cooper formulas cite source papers via @see tags.
 */

import type { PrismProject } from '@/types/prism-project';
import type { RdMetrics } from '@/types/rd-metrics';

const ACTIVE_STATUSES = new Set<PrismProject['status']>(['active', 'on-hold', 'red-flag']);

/**
 * Kill rate: fraction of decided projects that were killed.
 * Numerator: killed. Denominator: killed + launched (completed) + active.
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA. §Kill Rate KPI.
 */
export function calculateKillRate(projects: PrismProject[]): number {
  const killed = projects.filter(p => p.status === 'killed').length;
  const launched = projects.filter(p => p.status === 'completed').length;
  const active = projects.filter(p => ACTIVE_STATUSES.has(p.status)).length;
  const total = killed + launched + active;
  return total === 0 ? 0 : killed / total;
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
 * On-time gate rate: fraction of gate arrivals that occurred on or before the projected date.
 * For each project with projectedGateDates defined, checks whether the project reached
 * gateNumber (or beyond) by the projected date for that gate, using stageChangedAt as the
 * arrival timestamp.
 * Returns null when no gate date data is available.
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA. §Schedule Discipline.
 */
export function calculateOnTimeGateRate(projects: PrismProject[]): number | null {
  let onTime = 0;
  let total = 0;

  for (const project of projects) {
    if (!project.projectedGateDates || !project.stageChangedAt) continue;

    for (const [gateKey, projectedDate] of Object.entries(project.projectedGateDates)) {
      const gate = parseInt(gateKey, 10);
      if (isNaN(gate) || !projectedDate) continue;
      if (project.gateNumber < gate) continue;

      total++;
      const arrived = new Date(project.stageChangedAt).getTime();
      const projected = new Date(projectedDate).getTime();
      if (arrived <= projected) onTime++;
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
  totalRdSpend: number
): RdMetrics {
  return {
    killRate: calculateKillRate(projects),
    hitRate: calculateHitRate(projects),
    onTimeGateRate: calculateOnTimeGateRate(projects),
    cycleTime: calculateMedianCycleTime(projects),
    rdIntensity: calculateRdIntensity(totalRdSpend, portfolioRevenue),
    activeCount: projects.filter(p => ACTIVE_STATUSES.has(p.status)).length,
    killedCount: projects.filter(p => p.status === 'killed').length,
    launchedCount: projects.filter(p => p.status === 'completed').length,
  };
}
