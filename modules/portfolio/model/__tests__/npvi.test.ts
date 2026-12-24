import { describe, expect, it } from 'vitest';
import { calculatePortfolioNpvi, forecastCashFlowOn, launchesWithin } from '../npvi';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PostLaunchReview } from '@/modules/gates/model';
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
        cashFlows: [{ year: 1, amount: latestCashFlowAmount }],
      },
    };
  }

  it('returns null when totalAnnualSales is 0', () => {
    const result = calculatePortfolioNpvi([launched('2025-01-01', 100)], 0);
    expect(result).toBeNull();
  });

  it('counts a launched product still in Post-Launch, and not one killed or launching later', () => {
    const product = (more: Partial<PrismProject>): PrismProject => ({ ...launched('2025-06-01', 500), stage: 'post-launch', status: 'active', ...more });
    const today = new Date('2026-12-24T00:00:00Z');
    expect(launchesWithin([product({}), product({ status: 'killed' }), product({ actualLaunchDate: '2027-03-01' })], 5, today)).toHaveLength(1);
    expect(calculatePortfolioNpvi([product({})], 1000, 5, [], today)).toBe(0.5);
  });

  it("takes the sales a post-launch review recorded over the forecast, a year's zero included", () => {
    const today = new Date('2026-12-24T00:00:00Z');
    const project = launched('2025-06-01', 500);
    const review = (actualRevenue12m: number): PostLaunchReview => ({
      id: 'r', reviewedBy: 'Ana', projectId: project.id, reviewType: 'final', reviewedAt: '2026-06-01', metFinancialObjectives: false, createdAt: '2026-06-01', updatedAt: '2026-06-01', actualRevenue12m,
    });
    expect(calculatePortfolioNpvi([project], 1000, 5, [review(100)], today)).toBe(0.1);
    expect(calculatePortfolioNpvi([project], 1000, 5, [review(0)], today)).toBe(0);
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

describe('forecastCashFlowOn', () => {
  const flows = [1300, 1900, 2200, 2200, 2000].map((amount, i) => ({ year: i + 1, amount }));
  it.each([
    ['2025-07-01', 1300],
    ['2026-12-10', 1300],
    ['2027-07-01', 1900],
    ['2040-01-01', 2000],
  ])('reads the last full year since a June 2025 launch on %s as $%i', (date, sales) => {
    expect(forecastCashFlowOn(flows, '2025-06-02', new Date(date))).toBe(sales);
  });

  it('counts no sales for a loss, or for a lump sum in the launch year', () => {
    expect(forecastCashFlowOn([{ year: 1, amount: -50 }], '2025-06-02', new Date('2026-12-10'))).toBe(0);
    expect(forecastCashFlowOn([{ year: 0, amount: 9_000_000 }], '2025-06-02', new Date('2026-12-10'))).toBe(0);
    expect(forecastCashFlowOn([], '2025-06-02', new Date('2026-12-10'))).toBe(0);
  });
});

describe('launchesWithin', () => {
  it('counts projects launched in the lookback, the ones the NPVI rests on, completed or not', () => {
    const today = new Date('2026-12-24T00:00:00Z');
    const launched = (id: string, actualLaunchDate: string, status: 'completed' | 'active' = 'completed') => ({ ...makeProject({ gate: 5 }), id, status, actualLaunchDate });
    const projects = [launched('recent', '2025-06-01'), launched('old', '2020-06-01'), launched('post-launch', '2025-06-01', 'active')];
    expect(launchesWithin(projects, 5, today).map((p) => p.id)).toEqual(['recent', 'post-launch']);
    expect(launchesWithin(projects, 10, today).map((p) => p.id)).toEqual(['recent', 'old', 'post-launch']);
  });
});
