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
  it('has nothing to compare without a review, or without both amounts', () => {
    const none = { variance: null, projects: 0 };
    expect(calculatePortfolioRealization([])).toEqual({ revenue: none, cost: none, reviewedProjects: 0 });
    expect(calculatePortfolioRealization([makeReview({ actualRevenue12m: 5 })])).toEqual({ revenue: none, cost: none, reviewedProjects: 1 });
    expect(calculatePortfolioRealization([makeReview({ actualRevenue12m: 500_000, projectedRevenue12m: 0 })]).revenue.variance).toBeNull();
  });

  it('adds the amounts before comparing them, so a small success does not hide a large miss', () => {
    // 200K on 50K planned (+300%) and 500K on 1.35M (-63%): together 700K on 1.4M, half of plan.
    const { revenue } = calculatePortfolioRealization([
      makeReview({ id: 'a', projectId: 'small', actualRevenue12m: 200_000, projectedRevenue12m: 50_000 }),
      makeReview({ id: 'b', projectId: 'large', actualRevenue12m: 500_000, projectedRevenue12m: 1_350_000 }),
    ]);
    expect(revenue.variance).toBeCloseTo(-0.5, 10);
    expect(revenue.projects).toBe(2);
  });

  it('counts a project once, by its Final review, whatever came before or after', () => {
    const { cost, reviewedProjects } = calculatePortfolioRealization([
      makeReview({ id: 'initial', reviewType: 'initial', reviewedAt: '2026-01-01', actualTotalCost: 300, projectedTotalCost: 100 }),
      makeReview({ id: 'final', reviewType: 'final', reviewedAt: '2026-06-01', actualTotalCost: 90, projectedTotalCost: 100 }),
    ]);
    expect(cost).toEqual({ variance: expect.closeTo(-0.1, 10), projects: 1 });
    expect(reviewedProjects).toBe(1);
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
