import { describe, expect, it } from 'vitest';
import type { PrismProject } from '@/modules/projects/model';
import { optimizePortfolioExact } from '../optimizer-milp';
import { optimizePortfolio } from '../scenario-engine';
import { ALL_OVER_BUDGET_PROJECTS, GREEDY_COUNTEREXAMPLE_PROJECTS } from './optimizer-projects';

const [template] = GREEDY_COUNTEREXAMPLE_PROJECTS;
const project = (id: string, financials: Partial<PrismProject['financials']>, status: PrismProject['status'] = 'active'): PrismProject => ({
  ...template!,
  id,
  status,
  financials: { ...template!.financials, ...financials },
});

describe('optimizePortfolioExact', () => {
  it('finds the set ranking by PI misses', () => {
    expect(optimizePortfolio(GREEDY_COUNTEREXAMPLE_PROJECTS, 10)).toEqual(['p_high']);
    expect(optimizePortfolioExact(GREEDY_COUNTEREXAMPLE_PROJECTS, 10)?.toSorted()).toEqual(['p_mid_a', 'p_mid_b']);
  });

  it('funds nothing when nothing fits, and nothing of an empty portfolio', () => {
    expect(optimizePortfolioExact(ALL_OVER_BUDGET_PROJECTS, 3)).toEqual([]);
    expect(optimizePortfolioExact([], 10)).toEqual([]);
  });

  it('takes the same candidates as ranking by PI: no loss, no person-days, no ECV missing, none killed', () => {
    const pool = [
      project('kept', { ecv: 1, resourcesRemaining: 1 }),
      project('on-hold', { ecv: 1, resourcesRemaining: 1 }, 'on-hold'),
      project('killed', { ecv: 100, resourcesRemaining: 1 }, 'killed'),
      project('loses', { ecv: -1, resourcesRemaining: 1 }),
      project('gate-1', { ecv: null, resourcesRemaining: 1 }),
      project('people', { ecv: 100, resourcesRemaining: 1, resourcesRemainingUnit: 'person-days' }),
      project('fully-paid', { ecv: 5, resourcesRemaining: 0 }),
    ];
    const expected = ['fully-paid', 'kept', 'on-hold'];
    expect(optimizePortfolioExact(pool, 2)?.toSorted()).toEqual(expected);
    expect(optimizePortfolio(pool, 2).toSorted()).toEqual(expected);
  });

  it('is worth as much as the best of every possible set', () => {
    // A fixed pseudo-random stream, so a failure repeats.
    let seed = 7;
    const next = (max: number) => (seed = (seed * 16807) % 2147483647) % max;
    for (let round = 0; round < 40; round++) {
      const pool = Array.from({ length: 8 }, (_, i) => project(`p${i}`, { ecv: 1 + next(50), resourcesRemaining: next(30) }));
      const budget = 20 + next(60);
      let best = 0;
      for (let mask = 0; mask < 256; mask++) {
        const set = pool.filter((_, i) => mask & (1 << i));
        const cost = set.reduce((sum, p) => sum + p.financials.resourcesRemaining, 0);
        if (cost <= budget) best = Math.max(best, set.reduce((sum, p) => sum + (p.financials.ecv ?? 0), 0));
      }
      const chosen = new Set(optimizePortfolioExact(pool, budget));
      const worth = pool.filter((p) => chosen.has(p.id)).reduce((sum, p) => sum + (p.financials.ecv ?? 0), 0);
      expect(worth, `round ${round}`).toBe(best);
    }
  });
});
