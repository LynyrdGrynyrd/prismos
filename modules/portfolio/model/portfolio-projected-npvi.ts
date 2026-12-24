/**
 * Forward-looking NPVI — projects an active portfolio's contribution to the
 * vitality index using each project's `targetLaunchDate` (or fallback to
 * `projectedGateDates['5']`) as the planned launch anchor.
 *
 * Cooper publishes NPVI as a HISTORICAL metric over launched products
 * (`calculateNpvi`/`calculatePortfolioNpvi`). This forward-looking variant is a
 * **[PrismOS-original]** extension — useful as a leading indicator of pipeline
 * vitality before launches happen, but NOT a Cooper-published formula. UI must
 * label it clearly to avoid Cooper-attribution drift.
 *
 * @see Cooper, R.G., Desai, M., Green, L. & Kleinschmidt, E.J. (2024). "Strategies to Improve Portfolio Management of New Products." Research-Technology Management, 67(1), 55–66 (the historical NPVI).
 */

import type { PrismProject } from '@/modules/projects/model';
import { ecvGate, isActiveProject } from '@/modules/projects/model';
import { chanceOfSuccess } from '@/modules/financials/model';
import { forecastCashFlowOn } from './npvi';

/**
 * The active projects planned to launch within `lookbackYears` of `referenceDate`, each with its launch
 * date (`targetLaunchDate`, else `projectedGateDates['5']`) and a forecast to read sales from. A date
 * already missed counts as launching now, since the project has not launched.
 */
export function plannedLaunches(
  projects: readonly PrismProject[],
  lookbackYears: number,
  referenceDate: Date = new Date(),
): { project: PrismProject; launch: string }[] {
  const horizon = yearsAfter(referenceDate, lookbackYears);
  const today = referenceDate.toISOString();
  return projects.filter(isActiveProject).flatMap((project) => {
    // Launched already: `launchesWithin` counts it.
    if (project.actualLaunchDate !== undefined && project.actualLaunchDate <= today) return [];
    const planned = project.targetLaunchDate ?? project.projectedGateDates?.['5'];
    if (planned === undefined || project.financials.cashFlows.length === 0) return [];
    const launch = planned < today ? today : planned;
    return new Date(launch) <= horizon ? [{ project, launch }] : [];
  });
}

function yearsAfter(date: Date, years: number): Date {
  const later = new Date(date);
  later.setFullYear(later.getFullYear() + years);
  return later;
}

/**
 * The share of sales that new products are expected to bring `lookbackYears` from now: the forecast
 * sales, at that date, of the planned launches (`plannedLaunches`), each times its chance of getting
 * there and succeeding (the ECV's own probabilities for the stages ahead). They add to today's sales,
 * so the share never passes 100%.
 *
 * @returns Projected NPVI as decimal 0–1, or null when totalAnnualSales is 0.
 */
export function calculateProjectedPortfolioNpvi(
  projects: PrismProject[],
  totalAnnualSales: number,
  lookbackYears = 5,
  referenceDate: Date = new Date(),
): number | null {
  if (totalAnnualSales === 0) return null;
  const horizon = yearsAfter(referenceDate, lookbackYears);
  const expected = plannedLaunches(projects, lookbackYears, referenceDate).reduce(
    (sum, { project, launch }) =>
      sum + forecastCashFlowOn(project.financials.cashFlows, launch, horizon) * chanceOfSuccess(project.financials, ecvGate(project)),
    0,
  );
  return expected / (totalAnnualSales + expected);
}
