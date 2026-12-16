/**
 * Optimizer test fixtures (F1 — Tier 1 portfolio optimization).
 *
 * Provides: (a) named PrismProject sets the optimizer can run against,
 *           (b) named constraint-set scenarios that exercise each
 *               OptimizationConstraint type plus infeasibility cases.
 *
 * Constraint metadata (prerequisites, mutex groups, bucket tags) lives in
 * the constraint-set fixtures rather than as fields on PrismProject — this
 * keeps the production schema unchanged and matches the optimizer's
 * (projects, constraints) → result contract.
 */

import type { PrismProject } from '@/modules/projects/model';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';

// ---------------------------------------------------------------------------
// Project sets
// ---------------------------------------------------------------------------

/**
 * Greedy-by-PI counterexample (the classic 0-1 knapsack failure mode).
 *
 * Budget = 10. P_high has the highest PI but blocks two medium-PI projects
 * that together would dominate.
 *
 *   P_high : cost 7, ECV 9 (PI=1.29)  ← greedy picks this
 *   P_mid_a: cost 5, ECV 6 (PI=1.20)  ← MILP picks {P_mid_a, P_mid_b} = ECV 12
 *   P_mid_b: cost 5, ECV 6 (PI=1.20)
 *
 * Greedy ECV = 9; MILP optimal ECV = 12; gap = $3.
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

/**
 * Empty / pathological cases.
 */
export const EMPTY_PROJECT_LIST: PrismProject[] = [];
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

// ---------------------------------------------------------------------------
// Constraint scenarios — concrete OptimizationConstraint[] values
//
// These are typed-as-readonly arrays so tests can pass them directly to the
// optimizer. Constraint shape is defined in modules/scenarios/model/optimizer-types.ts (built in
// step A2). The shape used here matches that interface exactly — if A2's
// shape evolves, update these fixtures together.
// ---------------------------------------------------------------------------

import type { OptimizationConstraint } from '../optimizer-types';

export const BUDGET_10_ONLY: readonly OptimizationConstraint[] = [
  { version: 1, type: 'budget', max: 10 },
];

export const BUDGET_18_ONLY: readonly OptimizationConstraint[] = [
  { version: 1, type: 'budget', max: 18 },
];

/** Infeasible: the budget is smaller than any single project's cost. */
export const INFEASIBLE_BUDGET_TOO_TIGHT: readonly OptimizationConstraint[] = [
  { version: 1, type: 'budget', max: 3 }, // Smaller than any single project's cost
];
