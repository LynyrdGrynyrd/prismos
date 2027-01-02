/**
 * Unrisked full-project financial metrics (NPV, IRR, discounted payback) for CFO discussions.
 *
 * These metrics evaluate the full-project investment against projected post-launch cash flows
 * BEFORE applying Cooper's gate-specific stage probabilities. They are strictly separate from
 * Cooper's gate-specific ECV and PI formulas.
 */

import { calculatePV } from './financial-calculator';
import type { ProjectFinancials } from './project-financials';

export interface CfoMetrics {
  totalInvestment: number;
  unriskedNpv: number | null;
  irr: number | null;
  discountedPaybackYears: number | null;
}

const IRR_PROBES = [
  -0.99, -0.95, -0.9, -0.75, -0.5, -0.25, -0.1,
  0, 0.05, 0.1, 0.2, 0.35, 0.5, 0.75, 1, 2, 5, 10, 25, 50, 100,
] as const;

/** Aggregate cash flows by integer year, returning ascending [year, amount] pairs. */
function aggregateByYear(cashFlows: readonly { year: number; amount: number }[]): [number, number][] {
  const byYear = new Map<number, number>();
  for (const flow of cashFlows) {
    byYear.set(flow.year, (byYear.get(flow.year) ?? 0) + flow.amount);
  }
  return [...byYear.entries()].sort(([a], [b]) => a - b);
}

/** Sum of all four stage cost estimates. */
export function totalProjectInvestment(
  financials: Pick<ProjectFinancials, 'feasibilityCost' | 'devCost' | 'validationCost' | 'commercializationCost'>,
): number {
  return (
    (financials.feasibilityCost ?? 0)
    + (financials.devCost ?? 0)
    + (financials.validationCost ?? 0)
    + (financials.commercializationCost ?? 0)
  );
}

/**
 * Unrisked Internal Rate of Return (decimal, e.g. 0.10 = 10%) using bracketed bisection over
 * year-0 `-totalInvestment` plus `cashFlows`. Returns null when no finite root exists in (-0.99, 100).
 */
export function calculateIrr(
  totalInvestment: number,
  cashFlows: readonly { year: number; amount: number }[],
): number | null {
  if (!Number.isFinite(totalInvestment) || totalInvestment <= 0 || cashFlows.length === 0) return null;

  const series = aggregateByYear([{ year: 0, amount: -totalInvestment }, ...cashFlows]);
  const nonZero = series.map(([, amount]) => amount).filter((amount) => amount !== 0);
  const hasPositive = nonZero.some((amount) => amount > 0);
  const hasNegative = nonZero.some((amount) => amount < 0);
  if (!hasPositive || !hasNegative) return null;

  const npv = (rate: number): number => {
    let total = 0;
    for (const [year, amount] of series) {
      total += amount / Math.pow(1 + rate, year);
    }
    return total;
  };

  let prevRate: number = IRR_PROBES[0];
  let prevValue = npv(prevRate);
  if (Math.abs(prevValue) < 1e-9) return prevRate;

  for (let i = 1; i < IRR_PROBES.length; i += 1) {
    const rate: number = IRR_PROBES[i]!;
    const value = npv(rate);
    if (!Number.isFinite(value)) {
      prevRate = rate;
      prevValue = value;
      continue;
    }
    if (Math.abs(value) < 1e-9) return rate;
    if (Number.isFinite(prevValue) && ((prevValue < 0 && value > 0) || (prevValue > 0 && value < 0))) {
      let lo: number = prevRate;
      let hi: number = rate;
      let loVal = prevValue;
      for (let step = 0; step < 80; step += 1) {
        const mid = (lo + hi) / 2;
        const midVal = npv(mid);
        if (!Number.isFinite(midVal)) return null;
        if (Math.abs(midVal) < 1e-9 || Math.abs(hi - lo) < 1e-10) return mid;
        if ((loVal < 0 && midVal < 0) || (loVal > 0 && midVal > 0)) {
          lo = mid;
          loVal = midVal;
        } else {
          hi = mid;
        }
      }
      return (lo + hi) / 2;
    }
    prevRate = rate;
    prevValue = value;
  }

  return null;
}

/**
 * Unrisked Discounted Payback Period in years (linearly interpolated within the crossing year).
 * Returns null when cumulative discounted cash flow never recovers `totalInvestment`.
 */
export function calculateDiscountedPayback(
  totalInvestment: number,
  cashFlows: readonly { year: number; amount: number }[],
  discountRate: number,
): number | null {
  if (!Number.isFinite(totalInvestment) || totalInvestment <= 0 || cashFlows.length === 0 || !Number.isFinite(discountRate) || discountRate <= -1) {
    return null;
  }

  const paybackEps = 1e-9;
  const series = aggregateByYear(cashFlows);
  let cumulative = -totalInvestment;
  for (const [year, amount] of series) {
    if (year <= 0) cumulative += amount;
  }
  if (cumulative >= -paybackEps) return 0;

  let prevYear = 0;
  for (const [year, amount] of series) {
    if (year <= 0) continue;
    const dcf = amount / Math.pow(1 + discountRate, year);
    if (!Number.isFinite(dcf)) return null;
    const next = cumulative + dcf;
    if (cumulative < 0 && next >= -paybackEps && dcf > 0) {
      return prevYear + Math.min(1, -cumulative / dcf) * (year - prevYear);
    }
    cumulative = next;
    prevYear = year;
  }

  return null;
}

export function deriveCfoMetrics(
  financials: Pick<ProjectFinancials, 'feasibilityCost' | 'devCost' | 'validationCost' | 'commercializationCost' | 'cashFlows' | 'discountRate'>,
): CfoMetrics {
  const totalInvestment = totalProjectInvestment(financials);
  if (totalInvestment <= 0 || financials.cashFlows.length === 0) {
    return {
      totalInvestment,
      unriskedNpv: null,
      irr: null,
      discountedPaybackYears: null,
    };
  }
  const pv = calculatePV(financials.cashFlows, financials.discountRate);
  return {
    totalInvestment,
    unriskedNpv: pv - totalInvestment,
    irr: calculateIrr(totalInvestment, financials.cashFlows),
    discountedPaybackYears: calculateDiscountedPayback(totalInvestment, financials.cashFlows, financials.discountRate),
  };
}
