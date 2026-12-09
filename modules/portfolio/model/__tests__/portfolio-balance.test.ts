import { describe, expect, it } from 'vitest';
import { calculatePortfolioBalance } from '../portfolio-balance';
import { makeProject } from '@/components/prism/__tests__/fixtures/canvas-fixtures';
import type { StrategicBucket } from '@/types/prism-portfolio';
import type { PrismProject } from '@/types/prism-project';

const BUCKETS: StrategicBucket[] = [
  { id: 'b1', name: 'Incremental', targetAllocationPercent: 60, color: '#1e3a5f' },
  { id: 'b2', name: 'Adjacent', targetAllocationPercent: 30, color: '#f59e0b' },
  { id: 'b3', name: 'Transformational', targetAllocationPercent: 10, color: '#059669' },
];

function project(innovationType: PrismProject['innovationType'], ecv: number): PrismProject {
  const base = makeProject({ gate: 3 });
  return {
    ...base,
    id: `${innovationType}-${ecv}`,
    innovationType,
    financials: { ...base.financials, ecv },
  };
}

describe('calculatePortfolioBalance', () => {
  it('returns score=1 + hasBuckets=false when no buckets configured', () => {
    const result = calculatePortfolioBalance([project('incremental', 100)], []);
    expect(result.score).toBe(1);
    expect(result.scorePercent).toBe(100);
    expect(result.hasBuckets).toBe(false);
  });

  it('returns score=1 (perfect alignment) when actual matches target exactly', () => {
    // 60/30/10 split using ECV 60/30/10
    const projects = [
      project('incremental', 60),
      project('adjacent', 30),
      project('transformational', 10),
    ];
    const result = calculatePortfolioBalance(projects, BUCKETS);
    expect(result.score).toBeCloseTo(1, 5);
    expect(result.totalDeviationPoints).toBeCloseTo(0, 5);
    expect(result.hasBuckets).toBe(true);
  });

  it('returns lower score as deviation grows', () => {
    // All ECV in incremental → 100% incremental, 0% adjacent, 0% transformational
    // Deviations: |60-100| + |30-0| + |10-0| = 40 + 30 + 10 = 80 → score = 1 - 80/200 = 0.6
    const projects = [project('incremental', 100)];
    const result = calculatePortfolioBalance(projects, BUCKETS);
    expect(result.totalDeviationPoints).toBeCloseTo(80, 5);
    expect(result.score).toBeCloseTo(0.6, 5);
    expect(result.scorePercent).toBe(60);
  });

  it('clamps score to 0 (never negative) when deviation maxes out', () => {
    // Two single-bucket portfolios with extreme buckets:
    // Bucket "X" target=0% but actual=100% (100 deviation),
    // Bucket "Y" target=100% but actual=0% (100 deviation)
    // Total deviation = 200 → score = 0
    const extremeBuckets: StrategicBucket[] = [
      { id: 'x', name: 'Incremental', targetAllocationPercent: 0, color: '#1e3a5f' },
      { id: 'y', name: 'Adjacent', targetAllocationPercent: 100, color: '#f59e0b' },
    ];
    const projects = [project('incremental', 100)];
    const result = calculatePortfolioBalance(projects, extremeBuckets);
    expect(result.totalDeviationPoints).toBeCloseTo(200, 5);
    expect(result.score).toBe(0);
  });

  it('hasBuckets=true even when no projects match buckets', () => {
    const result = calculatePortfolioBalance([], BUCKETS);
    expect(result.hasBuckets).toBe(true);
  });

  it('falls back to count-based allocation when total ECV is 0', () => {
    // All projects ECV=0 → calculateBucketAllocation falls back to count
    // 1 incremental, 1 adjacent → 50/50 split
    // Targets 60/30/10. Deviations = |60-50| + |30-50| + |10-0| = 10+20+10 = 40
    const projects = [
      project('incremental', 0),
      project('adjacent', 0),
    ];
    const result = calculatePortfolioBalance(projects, BUCKETS);
    expect(result.totalDeviationPoints).toBeCloseTo(40, 5);
    expect(result.score).toBeCloseTo(0.8, 5);
  });
});

import { calculatePortfolioNpvi } from '../portfolio-balance';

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
