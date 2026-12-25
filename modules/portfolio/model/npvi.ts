import type { PrismProject } from '@/modules/projects/model';
import { standingReview, type PostLaunchReview } from '@/modules/gates/model';
import { calculateNpvi } from '@/modules/financials/model';

/**
 * Where a New Product Vitality Index usually lies, for a five-year window: a range Cooper calls typical,
 * not a mark of a good firm.
 *
 * @see Cooper, R.G., Desai, M., Green, L. & Kleinschmidt, E.J. (2024). "Strategies to Improve Portfolio Management of New Products." Research-Technology Management, 67(1), 55–66, p. 61 ("Typically NPVI is 25 percent to 32 percent"; the firms studied had 22%).
 */
export const NPVI_TYPICAL = { low: 0.25, high: 0.32, years: 5 };

/**
 * A product's yearly sales on `date`, read from its forecast: the cash flow of the last full year
 * since launch (year 1 while the first runs), or of the last year forecast once those have passed.
 * 0 when that year earns nothing. A net cash flow is less than sales, so an NPVI made of these is a
 * low estimate.
 */
export function forecastCashFlowOn(cashFlows: readonly { year: number; amount: number }[], launchDate: string, date: Date): number {
  // Year 0 is left out: a lump sum there (a CSV import's expected revenue) is a lifetime's value, not a year's sales.
  const last = Math.max(0, ...cashFlows.map((cf) => cf.year));
  if (last === 0) return 0;
  const yearsOut = (date.getTime() - new Date(launchDate).getTime()) / (365.25 * 24 * 60 * 60 * 1000);
  const year = Math.min(last, Math.max(1, Math.floor(yearsOut)));
  return Math.max(0, cashFlows.filter((cf) => cf.year === year).reduce((sum, cf) => sum + cf.amount, 0));
}

/** The projects launched in the `lookbackYears` before `today`: any not killed whose actual launch date has come, reviewed or not. */
export function launchesWithin(projects: readonly PrismProject[], lookbackYears: number, today: Date = new Date()): PrismProject[] {
  const cutoff = new Date(today);
  cutoff.setFullYear(cutoff.getFullYear() - lookbackYears);
  return projects.filter(({ status, actualLaunchDate }) => {
    if (status === 'killed' || !actualLaunchDate) return false;
    const launch = new Date(actualLaunchDate);
    return launch >= cutoff && launch <= today;
  });
}

/**
 * A launched product's sales in a year: the twelve months its post-launch review recorded, else its
 * forecast (`forecastCashFlowOn`).
 */
export function yearlySales(project: PrismProject, reviews: readonly PostLaunchReview[], today: Date): { amount: number; recorded: boolean } {
  const recorded = standingReview(reviews, project.id)?.actualRevenue12m;
  return recorded === undefined
    ? { amount: forecastCashFlowOn(project.financials.cashFlows, project.actualLaunchDate!, today), recorded: false }
    : { amount: recorded, recorded: true };
}

/**
 * Portfolio NPVI: the share of `totalAnnualSales` that comes from products launched in the last
 * `lookbackYears` (`launchesWithin`), each at its `yearlySales`.
 *
 * @returns NPVI as a decimal, or null when totalAnnualSales is 0. Above 1 the total is wrong: a part cannot pass the whole.
 * @see Cooper, R.G., Desai, M., Green, L. & Kleinschmidt, E.J. (2024). "Strategies to Improve Portfolio Management of New Products." Research-Technology Management, 67(1), 55–66.
 */
export function calculatePortfolioNpvi(
  projects: PrismProject[],
  totalAnnualSales: number,
  lookbackYears = 5,
  reviews: readonly PostLaunchReview[] = [],
  today: Date = new Date(),
): number | null {
  const launched = launchesWithin(projects, lookbackYears, today).map((project) => ({
    launchDate: project.actualLaunchDate!,
    annualRevenue: yearlySales(project, reviews, today).amount,
  }));
  return calculateNpvi(launched, totalAnnualSales, lookbackYears, today);
}
