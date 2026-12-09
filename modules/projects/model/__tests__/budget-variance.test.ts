import { describe, it, expect } from 'vitest';
import { calculateBudgetVariance, calculatePortfolioBudgetHealth } from '../budget-variance';
import {
  PHASE2_FIXTURE_PROJECTS,
  COMPLETED_HIT_PROJECT,
  OVER_BUDGET_PROJECT,
} from '@/composition/testing/fixtures/phase2-projects';
import type { PrismProject } from '../prism-project';
import { applyPatch } from '@/shared/lib/patch';

function makeProject(
  id: string,
  planned: Record<string, number> | undefined,
  actual: Record<string, number> | undefined,
  status: PrismProject['status'] = 'active',
): PrismProject {
  return {
    ...COMPLETED_HIT_PROJECT,
    id,
    status,
    financials: applyPatch(
      { ...COMPLETED_HIT_PROJECT.financials },
      { plannedCostByStage: planned, actualCostByStage: actual },
    ),
  };
}

describe('calculateBudgetVariance', () => {
  it('both null → no-data status with null fields', () => {
    const p = makeProject('p1', undefined, undefined);
    const result = calculateBudgetVariance(p);
    expect(result.status).toBe('no-data');
    expect(result.totalPlanned).toBeNull();
    expect(result.totalActual).toBeNull();
    expect(result.variancePercent).toBeNull();
    expect(result.varianceAbsolute).toBeNull();
  });

  it('planned set but actual null → no-data', () => {
    const p = makeProject('p2', { stage1: 100_000 }, undefined);
    const result = calculateBudgetVariance(p);
    expect(result.status).toBe('no-data');
  });

  it('4% overrun → on-budget (within 5% threshold)', () => {
    const p = makeProject(
      'p3',
      { s1: 100_000 },
      { s1: 104_000 }, // 4% over
    );
    const result = calculateBudgetVariance(p);
    expect(result.status).toBe('on-budget');
    expect(result.variancePercent).toBeCloseTo(4.0);
  });

  it('exactly 5% overrun → on-budget (boundary inclusive)', () => {
    const p = makeProject('p-boundary', { s1: 100_000 }, { s1: 105_000 });
    const result = calculateBudgetVariance(p);
    expect(result.status).toBe('on-budget');
  });

  it('10% overrun → over-budget', () => {
    const p = makeProject(
      'p4',
      { s1: 100_000 },
      { s1: 110_000 }, // 10% over
    );
    const result = calculateBudgetVariance(p);
    expect(result.status).toBe('over-budget');
    expect(result.variancePercent).toBeCloseTo(10.0);
    expect(result.varianceAbsolute).toBeCloseTo(10_000);
  });

  it('-10% underrun → under-budget', () => {
    const p = makeProject(
      'p5',
      { s1: 100_000 },
      { s1: 90_000 }, // 10% under
    );
    const result = calculateBudgetVariance(p);
    expect(result.status).toBe('under-budget');
    expect(result.variancePercent).toBeCloseTo(-10.0);
  });

  it('planned=0 (all stages zero) → no-data (division guard)', () => {
    const p = makeProject('p6', { s1: 0 }, { s1: 5_000 });
    const result = calculateBudgetVariance(p);
    expect(result.status).toBe('no-data');
    expect(result.variancePercent).toBeNull();
  });

  it('over-budget fixture project has correct status', () => {
    const result = calculateBudgetVariance(OVER_BUDGET_PROJECT);
    expect(result.status).toBe('over-budget');
    // 378000 actual / 350000 planned = 8%
    expect(result.variancePercent).toBeCloseTo(8.0, 0);
  });

  it('projectId is preserved in result', () => {
    const result = calculateBudgetVariance(OVER_BUDGET_PROJECT);
    expect(result.projectId).toBe(OVER_BUDGET_PROJECT.id);
  });
});

describe('calculatePortfolioBudgetHealth', () => {
  it('empty portfolio → all zeros, null portfolioVariancePercent', () => {
    const result = calculatePortfolioBudgetHealth([]);
    expect(result.overBudgetCount).toBe(0);
    expect(result.underBudgetCount).toBe(0);
    expect(result.onBudgetCount).toBe(0);
    expect(result.noDataCount).toBe(0);
    expect(result.portfolioVariancePercent).toBeNull();
    expect(result.totalPlanned).toBe(0);
    expect(result.totalActual).toBe(0);
  });

  it('mixed statuses → correct counts', () => {
    const projects = [
      makeProject('over', { s: 100_000 }, { s: 115_000 }), // 15% over
      makeProject('under', { s: 100_000 }, { s: 80_000 }),  // 20% under
      makeProject('on', { s: 100_000 }, { s: 103_000 }),    // 3% on-budget
      makeProject('nodata', undefined, undefined),
    ];
    const result = calculatePortfolioBudgetHealth(projects);
    expect(result.overBudgetCount).toBe(1);
    expect(result.underBudgetCount).toBe(1);
    expect(result.onBudgetCount).toBe(1);
    expect(result.noDataCount).toBe(1);
  });

  it('portfolio variance is aggregate across all projects with data', () => {
    const projects = [
      makeProject('a', { s: 100_000 }, { s: 110_000 }),
      makeProject('b', { s: 100_000 }, { s: 90_000 }),
    ];
    const result = calculatePortfolioBudgetHealth(projects);
    // total planned = 200k, total actual = 200k → 0%
    expect(result.portfolioVariancePercent).toBeCloseTo(0);
    expect(result.totalPlanned).toBe(200_000);
    expect(result.totalActual).toBe(200_000);
  });

  it('fixture data runs without throwing and has correct noDataCount', () => {
    const result = calculatePortfolioBudgetHealth(PHASE2_FIXTURE_PROJECTS);
    expect(() => calculatePortfolioBudgetHealth(PHASE2_FIXTURE_PROJECTS)).not.toThrow();
    // Projects without plannedCostByStage: p1-discovery, p2-scoping, p6-killed, p8-veryhigh
    expect(result.noDataCount).toBeGreaterThan(0);
  });
});
