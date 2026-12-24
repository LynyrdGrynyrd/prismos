/** Named project sets the optimizers are tested against. */

import type { PrismProject } from '@/modules/projects/model';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';

/**
 * Where ranking by PI misses the best set. On a budget of 10, p_high has the highest PI but blocks two
 * projects worth more together:
 *
 *   p_high : cost 7, ECV 9 (PI 1.29)  ← ranking by PI funds this: 9
 *   p_mid_a: cost 5, ECV 6 (PI 1.20)  ← the exact set is the two of these: 12
 *   p_mid_b: cost 5, ECV 6 (PI 1.20)
 */
export const GREEDY_COUNTEREXAMPLE_PROJECTS: PrismProject[] = [
  makeProject({ name: 'P_high' })  ,
  makeProject({ name: 'P_mid_a' }),
  makeProject({ name: 'P_mid_b' }),
].map((p, i) => {
  const id = ['p_high', 'p_mid_a', 'p_mid_b'][i]!;
  const cost = i === 0 ? 7 : 5;
  const ecv = i === 0 ? 9 : 6;
  return {
    ...p,
    id,
    name: id,
    financials: { ...p.financials, ecv, resourcesRemaining: cost },
  };
});

export const ALL_OVER_BUDGET_PROJECTS: PrismProject[] = [
  ['too_big_a', 10, 100],
  ['too_big_b', 10, 100],
].map(([id, ecv, cost]) => {
  const base = makeProject({});
  return {
    ...base,
    id: id as string,
    name: id as string,
    financials: {
      ...base.financials,
      ecv: ecv as number,
      resourcesRemaining: cost as number,
    },
  };
});
