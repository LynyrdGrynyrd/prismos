import { describe, expect, it } from 'vitest';
import { calculatePortfolioNpvi } from '../npvi';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject } from '@/modules/projects/model';

describe('calculatePortfolioNpvi', () => {
  function launched(actualLaunchDate: string, latestCashFlowAmount: number): PrismProject {
    const base = makeProject({ gate: 5 });
    return {
      ...base,
      id: `done-${actualLaunchDate}`,
      status: 'completed',
      actualLaunchDate,
      financials: {
        ...base.financials,
        cashFlows: [{ year: 0, amount: latestCashFlowAmount }],
      },
    };
  }

  it('returns null when totalAnnualSales is 0', () => {
    const result = calculatePortfolioNpvi([launched('2025-01-01', 100)], 0);
    expect(result).toBeNull();
  });

  it('skips non-completed projects even with actualLaunchDate', () => {
    // status='active' but actualLaunchDate set — should NOT count
    const base = makeProject({ gate: 5 });
    const partial: PrismProject = {
      ...base,
      id: 'partial',
      status: 'active',
      actualLaunchDate: '2025-06-01',
      financials: { ...base.financials, cashFlows: [{ year: 0, amount: 500 }] },
    };
    const result = calculatePortfolioNpvi([partial], 1000);
    expect(result).toBe(0);
  });

  it('sums revenue across recent launches and divides by total annual sales', () => {
    const recent1 = launched(new Date().toISOString(), 200);
    const recent2 = launched(new Date().toISOString(), 300);
    const result = calculatePortfolioNpvi([recent1, recent2], 1000);
    expect(result).toBeCloseTo(0.5, 5);
  });

  it('excludes products outside the lookback window', () => {
    const old = launched('2010-01-01', 500);
    const recent = launched(new Date().toISOString(), 200);
    const result = calculatePortfolioNpvi([old, recent], 1000, 5);
    expect(result).toBeCloseTo(0.2, 5);
  });
});
