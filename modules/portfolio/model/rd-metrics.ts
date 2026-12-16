/**
 * R&D portfolio metrics — pure functions, no side effects.
 * All Cooper formulas cite source papers via @see tags.
 */

import type { PrismProject } from '@/modules/projects/model';
import type { GateReviewRecord } from '@/modules/gates/model';
import { STAGES, isActiveProject, openingGate } from '@/modules/projects/model';

const DEVELOPMENT = STAGES.indexOf('development');

/**
 * Kill rates on each side of the start of Development (Gate 3 opens it; Gate 2 for RAPID):
 * Cooper wants weak projects killed early, before the big spend, and few killed once Development
 * starts (report 03).
 * - beforeDevelopment: projects killed before Development, of every project.
 * - inDevelopment: projects killed in Development or later, of the projects that reached it
 *   (in Development or a later stage, or launched); null until one has.
 * Read from the stage: a kill keeps the stage, so a kill at the gate into Development counts as
 * early. A stored gate number can predate the per-variant map (owner decision SM-08).
 *
 * @see Edgett, S.J. (2011). New Product Development: Process Benchmarks and Performance Metrics. PDI / APQC. (The average business kills 20.3% of the projects that enter Development; the top quartile 5.0%.)
 * @see docs/research/03-stage-gate-process.md §"Kill Rates and Portfolio Health"
 */
export function calculateKillRates(projects: readonly PrismProject[]): { beforeDevelopment: number; inDevelopment: number | null } {
  const reached = projects.filter((p) => p.status === 'completed' || STAGES.indexOf(p.stage) >= DEVELOPMENT);
  const killedLate = reached.filter((p) => p.status === 'killed').length;
  const killedEarly = projects.filter((p) => p.status === 'killed').length - killedLate;
  return {
    beforeDevelopment: projects.length === 0 ? 0 : killedEarly / projects.length,
    inDevelopment: reached.length === 0 ? null : killedLate / reached.length,
  };
}

/**
 * Kills in Development or later above this whole percent are flagged: a PrismOS reading of
 * report 03 (under 10% beyond Gate 3), between PDI/APQC's top quartile (5%) and average (20%).
 */
export const LATE_KILL_MARK = 10;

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
 * gate is skipped. Whether it has reached a gate is read from its stage, like the kill split:
 * a stored gate number can predate the per-variant map (owner decision SM-08). Dates are
 * YYYY-MM-DD. Returns null when no gate counts.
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
      } else if (openingGate(project.processVariant, project.stage) < gate && isActiveProject(project) && projectedDate < today) {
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

/** The R&D portfolio metrics the KPI cards show. */
export interface RdMetrics {
  killRates: { beforeDevelopment: number; inDevelopment: number | null };
  hitRate: number | null;
  onTimeGateRate: number | null;
  activeCount: number;
  killedCount: number;
  launchedCount: number;
}

/**
 * Roll-up: compute all R&D portfolio metrics in a single pass.
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
 */
export function calculateRdMetrics(
  projects: PrismProject[],
  reviews: readonly GateReviewRecord[],
  today: string,
): RdMetrics {
  return {
    killRates: calculateKillRates(projects),
    hitRate: calculateHitRate(projects),
    onTimeGateRate: calculateOnTimeGateRate(projects, reviews, today),
    activeCount: projects.filter(isActiveProject).length,
    killedCount: projects.filter(p => p.status === 'killed').length,
    launchedCount: projects.filter(p => p.status === 'completed').length,
  };
}
