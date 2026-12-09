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
import { isActiveProject } from '@/modules/projects/model';
import { calculateNpvi } from '@/modules/financials/model';

/**
 * Compute projected portfolio NPVI from active (un-launched) projects.
 *
 * A project counts toward the projection when status ∈ {active, on-hold,
 * red-flag} AND it has a planned launch date (`targetLaunchDate` or
 * `projectedGateDates['5']`). Annual revenue is approximated by the highest
 * positive cashflow on the project's financials (mirrors `calculatePortfolioNpvi`'s
 * historical convention so the two metrics are directly comparable).
 *
 * Projects without any planned launch date contribute 0 to the projection but
 * remain part of `totalAnnualSales` so the metric isn't artificially inflated
 * by sparse planning data.
 *
 * @returns Projected NPVI as decimal 0–1, or null when totalAnnualSales is 0.
 */
export function calculateProjectedPortfolioNpvi(
  projects: PrismProject[],
  totalAnnualSales: number,
  lookbackYears = 5,
  referenceDate: Date = new Date(),
): number | null {
  const horizonEnd = new Date(referenceDate);
  horizonEnd.setFullYear(horizonEnd.getFullYear() + lookbackYears);

  const projected = projects
    .filter((p) =>
      isActiveProject(p) &&
      Boolean(p.targetLaunchDate ?? p.projectedGateDates?.['5']),
    )
    .map((p) => {
      const launchDate = (p.targetLaunchDate ?? p.projectedGateDates?.['5']) as string;
      let annualRevenue = 0;
      let maxYear = -Infinity;
      for (const cf of p.financials.cashFlows ?? []) {
        if (cf.amount > 0 && cf.year > maxYear) {
          maxYear = cf.year;
          annualRevenue = cf.amount;
        }
      }
      return { launchDate, annualRevenue };
    })
    // Window: launches that fall AFTER referenceDate (forward) AND before referenceDate + lookback.
    // We feed `calculateNpvi` with `referenceDate = horizonEnd` and the same `lookbackYears`,
    // so its `cutoffDate = horizonEnd − lookback = referenceDate` — i.e., it counts launches
    // in [referenceDate, ∞). Pre-filter the upper bound here so distant-future launches are excluded.
    .filter((entry) => {
      const launch = new Date(entry.launchDate);
      return Number.isFinite(launch.getTime()) && launch <= horizonEnd;
    });

  return calculateNpvi(projected, totalAnnualSales, lookbackYears, horizonEnd);
}
