import { describe, expect, it } from 'vitest';
import { calculateProjectedPortfolioNpvi, plannedLaunches } from '../portfolio-projected-npvi';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject } from '@/modules/projects/model';

const REF_DATE = new Date('2026-01-01T00:00:00Z');

function projectWith(overrides: Partial<PrismProject> & { revenueYear?: number; revenue?: number } = {}): PrismProject {
  const base = makeProject({});
  const { revenueYear, revenue, ...rest } = overrides;
  const cashFlows = revenue !== undefined && revenueYear !== undefined
    ? [{ year: revenueYear, amount: revenue }]
    : [];
  return {
    ...base,
    id: rest.id ?? base.id,
    ...rest,
    financials: {
      ...base.financials,
      cashFlows,
    },
  };
}

// The fixture is at Gate 3: its chance of success is Pd 0.8 x Pv 0.7 x Pc 0.6 = 0.336.
const CHANCE = 0.336;

describe('calculateProjectedPortfolioNpvi', () => {
  it('returns null when totalAnnualSales=0 (division-by-zero guard)', () => {
    const projects = [projectWith({ status: 'active', targetLaunchDate: '2027-06-01', revenueYear: 1, revenue: 100 })];
    expect(calculateProjectedPortfolioNpvi(projects, 0, 5, REF_DATE)).toBeNull();
  });

  it('weighs a planned launch by its chance of success and adds its sales to the total', () => {
    const projects = [projectWith({ status: 'active', targetLaunchDate: '2027-06-01', revenue: 250, revenueYear: 1 })];
    const expected = 250 * CHANCE;
    expect(calculateProjectedPortfolioNpvi(projects, 1000, 5, REF_DATE)).toBeCloseTo(expected / (1000 + expected), 10);
  });

  it('never passes 100%, however large the forecasts', () => {
    const projects = [projectWith({ status: 'active', targetLaunchDate: '2027-06-01', revenue: 1_000_000, revenueYear: 1 })];
    const projected = calculateProjectedPortfolioNpvi(projects, 1, 5, REF_DATE)!;
    expect(projected).toBeLessThan(1);
    expect(projected).toBeGreaterThan(0.99);
  });

  it('reads the forecast year the product will be in at the horizon, not its best year', () => {
    // Launched mid-2027, it has run 3 full years by January 2031.
    const base = projectWith({ status: 'active', targetLaunchDate: '2027-06-01' });
    const cashFlows = [100, 200, 300, 4000, 5000].map((amount, i) => ({ year: i + 1, amount }));
    const project = { ...base, financials: { ...base.financials, cashFlows } };
    const expected = 300 * CHANCE;
    expect(calculateProjectedPortfolioNpvi([project], 1000, 5, REF_DATE)).toBeCloseTo(expected / (1000 + expected), 10);
  });

  it('falls back to projectedGateDates[5] when targetLaunchDate is absent', () => {
    const projects = [projectWith({ status: 'active', projectedGateDates: { '5': '2028-03-15' }, revenue: 400, revenueYear: 2 })];
    const expected = 400 * CHANCE;
    expect(calculateProjectedPortfolioNpvi(projects, 1000, 5, REF_DATE)).toBeCloseTo(expected / (1000 + expected), 10);
  });

  it('counts on-hold and red-flag projects, and no completed or killed one', () => {
    const launch = { targetLaunchDate: '2027-06-01', revenue: 100, revenueYear: 1 };
    const projects = (['on-hold', 'red-flag', 'completed', 'killed'] as const).map((status) => projectWith({ id: status, status, ...launch }));
    const expected = 200 * CHANCE;
    expect(calculateProjectedPortfolioNpvi(projects, 1000, 5, REF_DATE)).toBeCloseTo(expected / (1000 + expected), 10);
  });

  it('counts a missed launch date as launching now, and leaves out a launch past the horizon', () => {
    const late = projectWith({ status: 'active', targetLaunchDate: '2025-06-01', revenue: 500, revenueYear: 1 });
    const far = projectWith({ status: 'active', targetLaunchDate: '2035-06-01', revenue: 500, revenueYear: 1 });
    const expected = 500 * CHANCE;
    expect(calculateProjectedPortfolioNpvi([late], 1000, 5, REF_DATE)).toBeCloseTo(expected / (1000 + expected), 10);
    expect(calculateProjectedPortfolioNpvi([far], 1000, 5, REF_DATE)).toBe(0);
    expect(plannedLaunches([late, far], 5, REF_DATE).map(({ launch }) => launch)).toEqual([REF_DATE.toISOString()]);
  });

  it('is 0 without a forecast or a project', () => {
    expect(calculateProjectedPortfolioNpvi([projectWith({ status: 'active', targetLaunchDate: '2027-06-01' })], 1000, 5, REF_DATE)).toBe(0);
    expect(calculateProjectedPortfolioNpvi([], 1000, 5, REF_DATE)).toBe(0);
  });
});
