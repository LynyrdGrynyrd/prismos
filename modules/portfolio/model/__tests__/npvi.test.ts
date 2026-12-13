import { describe, expect, it } from 'vitest';
import { calculatePortfolioNpvi, npviBand, NPVI_AVERAGE_LOW, NPVI_BENCHMARK_LOW } from '../npvi';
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

describe('npviBand: one benchmark for the dashboard and the calculator', () => {
  it('is best-in-class from 25%, average from 20%, under-performing below (report 04, IRI 2020 + Cooper 2024)', () => {
    expect(npviBand(32)).toBe('best-in-class');
    expect(npviBand(25)).toBe('best-in-class');
    expect(npviBand(24.9)).toBe('average');
    expect(npviBand(20)).toBe('average');
    expect(npviBand(19.9)).toBe('under-performing');
    expect(npviBand(41)).toBe('best-in-class');
  });

  it('takes its cut-offs from the benchmark constants', () => {
    expect(npviBand(NPVI_BENCHMARK_LOW * 100)).toBe('best-in-class');
    expect(npviBand(NPVI_AVERAGE_LOW * 100)).toBe('average');
  });
});
