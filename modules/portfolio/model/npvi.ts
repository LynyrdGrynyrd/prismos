import type { PrismProject } from '@/modules/projects/model';
import { calculateNpvi } from '@/modules/financials/model';

/**
 * Industry benchmark for New Product Vitality Index.
 * NPVI = % of annual sales from products launched in the last 5 years.
 * Best-in-class benchmark: 25-32%.
 *
 * @see Cooper, R.G. (2024). Portfolio benchmarks. PDMA.
 */
export const NPVI_BENCHMARK_LOW = 0.25;
export const NPVI_BENCHMARK_HIGH = 0.32;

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
