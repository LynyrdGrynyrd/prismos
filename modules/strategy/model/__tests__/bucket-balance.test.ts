import { describe, expect, it } from 'vitest';
import { calculatePortfolioBalance } from '../bucket-balance';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { StrategicBucket } from '../strategic-buckets';
import type { PrismProject } from '@/modules/projects/model';

const BUCKETS: StrategicBucket[] = [
  { id: 'b1', name: 'Incremental', targetAllocationPercent: 60, color: '#1e3a5f' },
  { id: 'b2', name: 'Adjacent', targetAllocationPercent: 30, color: '#f59e0b' },
  { id: 'b3', name: 'Transformational', targetAllocationPercent: 10, color: '#059669' },
];

function project(innovationType: PrismProject['innovationType'], resources: number): PrismProject {
  const base = makeProject({ gate: 3 });
  return {
    ...base,
    id: `${innovationType}-${resources}`,
    innovationType,
    financials: { ...base.financials, resourcesRemaining: resources, resourcesRemainingUnit: 'dollars' },
  };
}

describe('calculatePortfolioBalance', () => {
  it('is null when no buckets are configured', () => {
    expect(calculatePortfolioBalance([project('incremental', 100)], [])).toBeNull();
  });

  it('is null when no counted project has resources remaining, so an empty portfolio shows no score', () => {
    expect(calculatePortfolioBalance([], BUCKETS)).toBeNull();
    expect(calculatePortfolioBalance([project('incremental', 0)], BUCKETS)).toBeNull();
  });

  it('scores 1 when every share matches its target', () => {
    const result = calculatePortfolioBalance(
      [project('incremental', 60), project('adjacent', 30), project('transformational', 10)],
      BUCKETS,
    );
    expect(result?.score).toBeCloseTo(1, 5);
    expect(result?.totalDeviationPoints).toBeCloseTo(0, 5);
  });

  it('scores lower as deviation grows', () => {
    // 100% incremental: |60-100| + |30-0| + |10-0| = 80 points, so 1 - 80/200 = 0.6.
    const result = calculatePortfolioBalance([project('incremental', 100)], BUCKETS);
    expect(result?.totalDeviationPoints).toBeCloseTo(80, 5);
    expect(result?.score).toBeCloseTo(0.6, 5);
    expect(result?.scorePercent).toBe(60);
  });

  it('clamps the score at 0 when deviation maxes out', () => {
    const extremeBuckets: StrategicBucket[] = [
      { id: 'x', name: 'Incremental', targetAllocationPercent: 0, color: '#1e3a5f' },
      { id: 'y', name: 'Adjacent', targetAllocationPercent: 100, color: '#f59e0b' },
    ];
    const result = calculatePortfolioBalance([project('incremental', 100)], extremeBuckets);
    expect(result?.totalDeviationPoints).toBeCloseTo(200, 5);
    expect(result?.score).toBe(0);
  });
});
