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
/** Below this the program under-performs (report 02: "NPVI below 20% typically signals an under-performing ... pipeline"). */
export const NPVI_AVERAGE_LOW = 0.2;

export type NpviBand = 'best-in-class' | 'average' | 'under-performing';

/**
 * Where an NPVI percent, as the screen shows it, sits against the benchmark: best-in-class from 25%,
 * average from 20%, under-performing below. The dashboard and the methodology calculator both band
 * with it, so one NPVI never reads two ways.
 *
 * @see Cooper, R.G. (2024). Portfolio benchmarks. PDMA.
 */
export function npviBand(percent: number): NpviBand {
  if (percent >= NPVI_BENCHMARK_LOW * 100) return 'best-in-class';
  if (percent >= NPVI_AVERAGE_LOW * 100) return 'average';
  return 'under-performing';
}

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

/** The projects launched in the `lookbackYears` before `today`: completed, with an actual launch date. */
export function launchesWithin(projects: readonly PrismProject[], lookbackYears: number, today: Date = new Date()): PrismProject[] {
  const cutoff = new Date(today);
  cutoff.setFullYear(cutoff.getFullYear() - lookbackYears);
  return projects.filter(({ status, actualLaunchDate }) => status === 'completed' && actualLaunchDate && new Date(actualLaunchDate) >= cutoff);
}

/**
 * Portfolio NPVI: the share of `totalAnnualSales` that comes from products launched in the last
 * `lookbackYears` (`launchesWithin`). Their sales today are read from their forecasts
 * (`forecastCashFlowOn`).
 *
 * @returns NPVI as decimal 0–1, or null when totalAnnualSales is 0.
 */
export function calculatePortfolioNpvi(
  projects: PrismProject[],
  totalAnnualSales: number,
  lookbackYears = 5,
  today: Date = new Date(),
): number | null {
  const launched = launchesWithin(projects, lookbackYears, today).map(({ actualLaunchDate, financials }) => ({
    launchDate: actualLaunchDate!,
    annualRevenue: forecastCashFlowOn(financials.cashFlows, actualLaunchDate!, today),
  }));
  return calculateNpvi(launched, totalAnnualSales, lookbackYears, today);
}
