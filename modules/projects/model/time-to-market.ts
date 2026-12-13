import { todayIso } from '@/shared/lib/format-utils';
import type { PrismProject } from './prism-project';

export interface TtmSummary {
  projectId: string;
  actualDays: number | null;
  projectedDays: number | null;
  slippageDays: number | null;
}

export interface PortfolioTtmStats {
  medianActualDays: number | null;
  upcomingLaunches: PrismProject[];
  completedTtm: TtmSummary[];
  benchmarkFasterPercent: number;
}

/** Whole days from one ISO date or timestamp to another, as `new Date` parses each (a date-only string is UTC midnight). */
export function daysBetween(fromIso: string, toIso: string): number {
  const diff = new Date(toIso).getTime() - new Date(fromIso).getTime();
  return Math.round(diff / 86_400_000);
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[mid - 1]! + sorted[mid]!) / 2)
    : sorted[mid]!;
}

export function calculateProjectTtm(project: PrismProject): TtmSummary {
  const actualDays =
    project.actualLaunchDate != null
      ? daysBetween(project.createdAt, project.actualLaunchDate)
      : null;

  const projectedDays =
    project.targetLaunchDate != null
      ? daysBetween(project.createdAt, project.targetLaunchDate)
      : null;

  const slippageDays =
    actualDays != null && projectedDays != null
      ? actualDays - projectedDays
      : null;

  return { projectId: project.id, actualDays, projectedDays, slippageDays };
}

export function calculatePortfolioTtm(projects: PrismProject[]): PortfolioTtmStats {
  const completedTtm = projects
    .filter(p => p.actualLaunchDate != null)
    .map(calculateProjectTtm);

  const actualDaysValues = completedTtm
    .map(s => s.actualDays)
    .filter((d): d is number => d != null);

  const today = todayIso();
  const upcomingLaunches = projects.filter(
    p => p.targetLaunchDate != null && p.targetLaunchDate >= today && p.actualLaunchDate == null,
  );

  return {
    medianActualDays: median(actualDaysValues),
    upcomingLaunches,
    completedTtm,
    benchmarkFasterPercent: 40,
  };
}
