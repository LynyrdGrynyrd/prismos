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

/** The day the project began: the start date someone entered, else the day its record was made. */
export function projectStart(project: Pick<PrismProject, 'startDate' | 'createdAt'>): string {
  return project.startDate ?? project.createdAt;
}

/** Whole months in a number of days. */
export function monthsIn(days: number): number {
  return Math.round(days / (365.25 / 12));
}

/** A length of time in whole months, as people say it: "23 months". */
export function formatMonths(days: number): string {
  const months = monthsIn(days);
  if (months === 0) return 'Under a month';
  return `${months} ${months === 1 ? 'month' : 'months'}`;
}

/** Days from the project's start to `date`; null without a date, or with one before the start, which says the start is wrong. */
function daysFromStart(project: PrismProject, date: string | undefined): number | null {
  if (date === undefined) return null;
  const days = daysBetween(projectStart(project), date);
  return days < 0 ? null : days;
}

export function calculateProjectTtm(project: PrismProject): TtmSummary {
  const { actualLaunchDate, targetLaunchDate } = project;
  return {
    projectId: project.id,
    actualDays: daysFromStart(project, actualLaunchDate),
    projectedDays: daysFromStart(project, targetLaunchDate),
    // Launch against target: neither end depends on the start.
    slippageDays: actualLaunchDate !== undefined && targetLaunchDate !== undefined ? daysBetween(targetLaunchDate, actualLaunchDate) : null,
  };
}

export function calculatePortfolioTtm(projects: PrismProject[]): PortfolioTtmStats {
  const completedTtm = projects.map(calculateProjectTtm).filter((s) => s.actualDays !== null);
  const actualDaysValues = completedTtm.flatMap((s) => s.actualDays ?? []);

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
