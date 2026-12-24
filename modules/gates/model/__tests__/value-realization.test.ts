import { describe, it, expect } from 'vitest';
import {
  calculateRevenueVariance,
  calculateCostVariance,
  calculateTimeVariance,
  calculatePortfolioRealization,
  launchResults,
} from '../value-realization';
import type { PostLaunchReview } from '../post-launch-review';

// Minimal fixture builder
function makeReview(overrides: Partial<PostLaunchReview> = {}): PostLaunchReview {
  return {
    id: 'r1',
    projectId: 'p1',
    reviewType: 'final',
    metFinancialObjectives: true,
    reviewedBy: 'tester',
    reviewedAt: '2026-01-01',
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    ...overrides,
  };
}

describe('calculateRevenueVariance', () => {
  it('over-performed: actual=1200000, projected=1000000 → variance=200000, variancePercent≈0.2', () => {
    const { variance, variancePercent } = calculateRevenueVariance(1_200_000, 1_000_000);
    expect(variance).toBe(200_000);
    expect(variancePercent).toBeCloseTo(0.2);
  });

  it('under-performed: actual=800000, projected=1000000 → variance=-200000, variancePercent≈-0.2', () => {
    const { variance, variancePercent } = calculateRevenueVariance(800_000, 1_000_000);
    expect(variance).toBe(-200_000);
    expect(variancePercent).toBeCloseTo(-0.2);
  });

  it('projected=0 → variancePercent is null (zero guard)', () => {
    const { variance, variancePercent } = calculateRevenueVariance(500_000, 0);
    expect(variance).toBe(500_000);
    expect(variancePercent).toBeNull();
  });

  it('both zero → variance=0, variancePercent=null', () => {
    const { variance, variancePercent } = calculateRevenueVariance(0, 0);
    expect(variance).toBe(0);
    expect(variancePercent).toBeNull();
  });

  it('negative projected (loss projection) → computes correctly', () => {
    const { variance, variancePercent } = calculateRevenueVariance(-200_000, -500_000);
    expect(variance).toBe(300_000);
    expect(variancePercent).toBeCloseTo(-0.6); // (−200k − −500k) / −500k = 300k / −500k = −0.6
  });
});

describe('calculateCostVariance', () => {
  it('over budget: actual=600000, projected=500000 → positive variance', () => {
    const { variance, variancePercent } = calculateCostVariance(600_000, 500_000);
    expect(variance).toBe(100_000);
    expect(variancePercent).toBeCloseTo(0.2);
  });

  it('projected=0 → variancePercent is null', () => {
    const { variancePercent } = calculateCostVariance(100_000, 0);
    expect(variancePercent).toBeNull();
  });

  it('under budget → negative variance', () => {
    const { variance, variancePercent } = calculateCostVariance(400_000, 500_000);
    expect(variance).toBe(-100_000);
    expect(variancePercent).toBeCloseTo(-0.2);
  });
});

describe('calculateTimeVariance', () => {
  it('late delivery: actual=2026-06-15, target=2026-06-01 → daysDelta=14, onTime=false', () => {
    const { daysDelta, onTime } = calculateTimeVariance('2026-06-15', '2026-06-01');
    expect(daysDelta).toBe(14);
    expect(onTime).toBe(false);
  });

  it('exact same date → daysDelta=0, onTime=true', () => {
    const { daysDelta, onTime } = calculateTimeVariance('2026-06-01', '2026-06-01');
    expect(daysDelta).toBe(0);
    expect(onTime).toBe(true);
  });

  it('early delivery → negative daysDelta, onTime=true', () => {
    const { daysDelta, onTime } = calculateTimeVariance('2026-05-25', '2026-06-01');
    expect(daysDelta).toBe(-7);
    expect(onTime).toBe(true);
  });
});

describe('calculatePortfolioRealization', () => {
  it('3 reviews: 2 met objectives, 1 did not → hitRate≈0.667', () => {
    const reviews = [
      makeReview({ id: 'r1', metFinancialObjectives: true }),
      makeReview({ id: 'r2', metFinancialObjectives: true }),
      makeReview({ id: 'r3', metFinancialObjectives: false }),
    ];
    const { hitRate, reviewCount } = calculatePortfolioRealization(reviews);
    expect(reviewCount).toBe(3);
    expect(hitRate).toBeCloseTo(2 / 3);
  });

  it('empty reviews → no averages, reviewCount=0', () => {
    const result = calculatePortfolioRealization([]);
    expect(result.avgRevenueVariance).toBeNull();
    expect(result.avgCostVariance).toBeNull();
    expect(result.hitRate).toBe(0);
    expect(result.reviewCount).toBe(0);
  });

  it('reviews with zero projected values (null variancePercent) → skipped in averages', () => {
    const reviews = [
      makeReview({
        id: 'r1',
        actualRevenue12m: 500_000,
        projectedRevenue12m: 0, // triggers null variancePercent
        metFinancialObjectives: true,
      }),
      makeReview({
        id: 'r2',
        actualRevenue12m: 1_200_000,
        projectedRevenue12m: 1_000_000,
        metFinancialObjectives: true,
      }),
    ];
    const { avgRevenueVariance } = calculatePortfolioRealization(reviews);
    // Only r2 contributes: (1.2M - 1M) / 1M = 0.2
    expect(avgRevenueVariance).toBeCloseTo(0.2);
  });

  it('no review with both cost values → no cost average, not 0%', () => {
    const { avgCostVariance } = calculatePortfolioRealization([
      makeReview({ id: 'r1', actualRevenue12m: 900_000, projectedRevenue12m: 1_000_000 }),
    ]);
    expect(avgCostVariance).toBeNull();
  });

  it('single review that met objectives → hitRate=1', () => {
    const { hitRate } = calculatePortfolioRealization([
      makeReview({ metFinancialObjectives: true }),
    ]);
    expect(hitRate).toBe(1);
  });

  it('single review that did not meet objectives → hitRate=0', () => {
    const { hitRate } = calculatePortfolioRealization([
      makeReview({ metFinancialObjectives: false }),
    ]);
    expect(hitRate).toBe(0);
  });

  it('averages both revenue and cost variances across eligible reviews', () => {
    const reviews = [
      makeReview({
        id: 'r1',
        actualRevenue12m: 1_200_000,
        projectedRevenue12m: 1_000_000,
        actualTotalCost: 600_000,
        projectedTotalCost: 500_000,
        metFinancialObjectives: true,
      }),
      makeReview({
        id: 'r2',
        actualRevenue12m: 800_000,
        projectedRevenue12m: 1_000_000,
        actualTotalCost: 400_000,
        projectedTotalCost: 500_000,
        metFinancialObjectives: false,
      }),
    ];
    const { avgRevenueVariance, avgCostVariance } = calculatePortfolioRealization(reviews);
    // revenue: (0.2 + -0.2) / 2 = 0
    expect(avgRevenueVariance).toBeCloseTo(0);
    // cost: (0.2 + -0.2) / 2 = 0
    expect(avgCostVariance).toBeCloseTo(0);
  });
});

describe('launchResults', () => {
  const plan = { projectedRevenue12m: 1_000_000, projectedTotalCost: 500_000, targetLaunchDate: '2026-02-01' };

  it('calls more revenue, less cost and an early launch good', () => {
    expect(launchResults({ ...plan, actualRevenue12m: 1_200_000, actualTotalCost: 450_000, actualLaunchDate: '2026-01-27' })).toEqual([
      { label: 'Revenue', text: '20.0% above plan', good: true },
      { label: 'Development cost', text: '10.0% under plan', good: true },
      { label: 'Launch date', text: '5 days early', good: true },
    ]);
  });

  it('calls a shortfall, a cost overrun and a late launch bad', () => {
    expect(launchResults({ ...plan, actualRevenue12m: 800_000, actualTotalCost: 600_000, actualLaunchDate: '2026-02-06' })).toEqual([
      { label: 'Revenue', text: '20.0% below plan', good: false },
      { label: 'Development cost', text: '20.0% over plan', good: false },
      { label: 'Launch date', text: '5 days late', good: false },
    ]);
  });

  it('says on plan and on time, and leaves out what has nothing to compare with', () => {
    expect(launchResults({ ...plan, actualRevenue12m: 1_000_000, actualLaunchDate: '2026-02-01' })).toEqual([
      { label: 'Revenue', text: 'On plan', good: true },
      { label: 'Launch date', text: 'On time', good: true },
    ]);
    expect(launchResults({ actualRevenue12m: 5, projectedRevenue12m: 0, actualTotalCost: 5 })).toEqual([]);
  });
});
