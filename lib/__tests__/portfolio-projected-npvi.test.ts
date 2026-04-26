import { describe, expect, it } from 'vitest';
import { calculateProjectedPortfolioNpvi } from '../portfolio-projected-npvi';
import { makeProject } from '@/components/prism/__tests__/fixtures/canvas-fixtures';
import type { PrismProject } from '@/types/prism-project';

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

describe('calculateProjectedPortfolioNpvi', () => {
  it('returns null when totalAnnualSales=0 (division-by-zero guard)', () => {
    const projects = [projectWith({ status: 'active', targetLaunchDate: '2027-06-01', revenueYear: 1, revenue: 100 })];
    expect(calculateProjectedPortfolioNpvi(projects, 0, 5, REF_DATE)).toBeNull();
  });

  it('counts active projects whose targetLaunchDate falls within the forward window', () => {
    const projects = [
      projectWith({ id: 'a', status: 'active', targetLaunchDate: '2027-06-01', revenue: 250, revenueYear: 1 }),
    ];
    expect(calculateProjectedPortfolioNpvi(projects, 1000, 5, REF_DATE)).toBeCloseTo(0.25, 5);
  });

  it('falls back to projectedGateDates[5] when targetLaunchDate is absent', () => {
    const projects = [
      projectWith({
        id: 'a',
        status: 'active',
        projectedGateDates: { '5': '2028-03-15' },
        revenue: 400,
        revenueYear: 2,
      }),
    ];
    expect(calculateProjectedPortfolioNpvi(projects, 1000, 5, REF_DATE)).toBeCloseTo(0.4, 5);
  });

  it('excludes completed and killed projects (forward-looking only)', () => {
    const projects = [
      projectWith({ id: 'a', status: 'completed', targetLaunchDate: '2027-06-01', revenue: 500, revenueYear: 1 }),
      projectWith({ id: 'b', status: 'killed', targetLaunchDate: '2027-06-01', revenue: 500, revenueYear: 1 }),
    ];
    expect(calculateProjectedPortfolioNpvi(projects, 1000, 5, REF_DATE)).toBe(0);
  });

  it('includes on-hold and red-flag projects (still part of the active pipeline)', () => {
    const projects = [
      projectWith({ id: 'a', status: 'on-hold', targetLaunchDate: '2027-06-01', revenue: 100, revenueYear: 1 }),
      projectWith({ id: 'b', status: 'red-flag', targetLaunchDate: '2027-06-01', revenue: 200, revenueYear: 1 }),
    ];
    expect(calculateProjectedPortfolioNpvi(projects, 1000, 5, REF_DATE)).toBeCloseTo(0.3, 5);
  });

  it('excludes launches outside the forward window (past or beyond horizon)', () => {
    const projects = [
      projectWith({ id: 'past', status: 'active', targetLaunchDate: '2025-06-01', revenue: 500, revenueYear: 1 }),
      projectWith({ id: 'far', status: 'active', targetLaunchDate: '2035-06-01', revenue: 500, revenueYear: 1 }),
    ];
    expect(calculateProjectedPortfolioNpvi(projects, 1000, 5, REF_DATE)).toBe(0);
  });

  it('zero-revenue projects count toward filtering but contribute 0 to projection', () => {
    const projects = [
      projectWith({ id: 'a', status: 'active', targetLaunchDate: '2027-06-01' }), // no cashFlows → 0 revenue
    ];
    expect(calculateProjectedPortfolioNpvi(projects, 1000, 5, REF_DATE)).toBe(0);
  });

  it('uses the highest positive cashflow year as the annual revenue proxy', () => {
    const base = makeProject({});
    const projects: PrismProject[] = [
      {
        ...base,
        id: 'a',
        status: 'active',
        targetLaunchDate: '2027-06-01',
        financials: {
          ...base.financials,
          cashFlows: [
            { year: 1, amount: 100 },
            { year: 3, amount: 300 }, // ← this one
            { year: 2, amount: 200 },
          ],
        },
      },
    ];
    expect(calculateProjectedPortfolioNpvi(projects, 1000, 5, REF_DATE)).toBeCloseTo(0.3, 5);
  });

  it('handles empty portfolio', () => {
    expect(calculateProjectedPortfolioNpvi([], 1000, 5, REF_DATE)).toBe(0);
  });
});
