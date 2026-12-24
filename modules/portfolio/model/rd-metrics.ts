/**
 * R&D portfolio metrics — pure functions, no side effects.
 * All Cooper formulas cite source papers via @see tags.
 */

import type { PrismProject } from '@/modules/projects/model';
import type { GateReviewRecord } from '@/modules/gates/model';
import { STAGES, isActiveProject, openingGate } from '@/modules/projects/model';

const DEVELOPMENT = STAGES.indexOf('development');

/** A rate with the cases it rests on: 1 of 1 launches is not 100% of anything yet. */
export interface Share {
  count: number;
  of: number;
}

/** A rate on fewer cases than this gets no verdict: one more case could turn it. A PrismOS convention. */
export const MIN_CASES = 5;

/** The share as a whole percent, the one a screen shows and a mark is read against; null with no cases. */
export function sharePercent({ count, of }: Share): number | null {
  return of === 0 ? null : Math.round((count / of) * 100);
}

/**
 * Kill rates on each side of the start of Development (Gate 3 opens it; Gate 2 for RAPID):
 * Cooper wants weak projects killed early, before the big spend, and few killed once Development
 * starts (report 03).
 * - beforeDevelopment: projects killed before Development, of every project.
 * - inDevelopment: projects killed in Development or later, of the projects that reached it
 *   (in Development or a later stage, or launched).
 * Read from the stage: a kill keeps the stage, so a kill at the gate into Development counts as
 * early. A stored gate number can predate the per-variant map (owner decision SM-08).
 *
 * @see Edgett, S.J. (2011). New Product Development: Process Benchmarks and Performance Metrics. PDI / APQC. (The average business kills 20.3% of the projects that enter Development; the top quartile 5.0%.)
 * @see docs/research/03-stage-gate-process.md §"Kill Rates and Portfolio Health"
 */
export function calculateKillRates(projects: readonly PrismProject[]): { beforeDevelopment: Share; inDevelopment: Share } {
  const reached = projects.filter((p) => p.status === 'completed' || STAGES.indexOf(p.stage) >= DEVELOPMENT);
  const killedLate = reached.filter((p) => p.status === 'killed').length;
  const killedEarly = projects.filter((p) => p.status === 'killed').length - killedLate;
  return {
    beforeDevelopment: { count: killedEarly, of: projects.length },
    inDevelopment: { count: killedLate, of: reached.length },
  };
}

/**
 * Kills in Development or later above this whole percent are flagged: a PrismOS reading of
 * report 03 (under 10% beyond Gate 3), between PDI/APQC's top quartile (5%) and average (20%).
 */
export const LATE_KILL_MARK = 10;

/**
 * Hit rate: the launched projects whose post-launch review says they met their target, of those reviewed.
 *
 * @see Cooper, R.G. (2024). "Winning at New Products." 5th ed. §Performance Metrics.
 */
export function calculateHitRate(projects: PrismProject[]): Share {
  const reviewed = projects.filter((p) => p.postLaunchReviewComplete === true);
  return { count: reviewed.filter((p) => p.hitRateMet === true).length, of: reviewed.length };
}

/**
 * The share of launched products that succeed in the average business, the mark a hit rate is read against.
 *
 * @see Markham, S.K. & Lee, H. (2013). "Product Development and Management Association's 2012 Comparative Performance Assessment Study." *JPIM* 30(3).
 * @see docs/research/31-literature-pass-2026-12.md
 */
export const AVERAGE_HIT_RATE = 61;

/**
 * On-time gate rate: the share of gate arrivals on or before their projected date.
 * Arrival at Gate G is the review date of the project's latest Go or Conditional Go at G
 * (PrismOS convention, G-08). A gate the project has not reached counts late once its
 * projected date is before `today`, unless the project is killed or completed; any other
 * gate is skipped. Whether it has reached a gate is read from its stage, like the kill split:
 * a stored gate number can predate the per-variant map (owner decision SM-08). Dates are
 * YYYY-MM-DD.
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA. §Schedule Discipline.
 */
export function calculateOnTimeGateRate(
  projects: PrismProject[],
  reviews: readonly GateReviewRecord[],
  today: string,
): Share {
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

  return { count: onTime, of: total };
}

/**
 * What the projects have spent so far, as a share of one year's revenue; null when no spend or no
 * revenue is entered. Not R&D intensity: that is one year's spend, and projects record theirs per
 * stage with no year.
 */
export function spentShareOfRevenue(projects: readonly PrismProject[], annualRevenue: number): number | null {
  const spent = projects
    .flatMap((p) => Object.values(p.financials.actualCostByStage ?? {}))
    .reduce((sum, cost) => sum + cost, 0);
  return spent === 0 || annualRevenue === 0 ? null : spent / annualRevenue;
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

/** The R&D portfolio metrics the KPI cards show, each with the cases it rests on. */
export interface RdMetrics {
  killRates: { beforeDevelopment: Share; inDevelopment: Share };
  hitRate: Share;
  onTimeGateRate: Share;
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
  };
}
