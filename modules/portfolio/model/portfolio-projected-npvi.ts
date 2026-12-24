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
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA. (historical NPVI definition)
 * @see Industrial Research Institute (IRI) (2020). "Industrial R&D Survey." (benchmark)
 */

import type { PrismProject } from '@/modules/projects/model';
import { ecvGate, isActiveProject } from '@/modules/projects/model';
import { chanceOfSuccess } from '@/modules/financials/model';
import { forecastCashFlowOn } from './npvi';

/**
 * The share of sales that new products are expected to bring `lookbackYears` from now: the forecast
 * sales, at that date, of the active projects that plan to launch before it, each times its chance of
 * getting there and succeeding (the ECV's own probabilities for the stages ahead). They add to today's
 * sales, so the share never passes 100%.
 *
 * A project counts when it is active and has a planned launch date (`targetLaunchDate` or
 * `projectedGateDates['5']`) between `referenceDate` and the horizon; a date already missed counts as
 * launching now, since the project has not launched.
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
  const horizon = new Date(referenceDate);
  horizon.setFullYear(horizon.getFullYear() + lookbackYears);
  const today = referenceDate.toISOString();

  const expected = projects.filter(isActiveProject).reduce((sum, project) => {
    const planned = project.targetLaunchDate ?? project.projectedGateDates?.['5'];
    if (planned === undefined || project.financials.cashFlows.length === 0) return sum;
    const launch = planned < today ? today : planned;
    if (!(new Date(launch) <= horizon)) return sum;
    const sales = forecastCashFlowOn(project.financials.cashFlows, launch, horizon);
    return sum + sales * chanceOfSuccess(project.financials, ecvGate(project));
  }, 0);
  return expected / (totalAnnualSales + expected);
}
