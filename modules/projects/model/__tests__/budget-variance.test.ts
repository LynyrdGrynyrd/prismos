import { describe, it, expect } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { PrismProject } from '../prism-project';
import { calculateBudgetVariance } from '../budget-variance';

type Costs = NonNullable<PrismProject['financials']['plannedCostByStage']>;

function project(plannedCostByStage: Costs, actualCostByStage: Costs, overrides: Partial<PrismProject> = {}): PrismProject {
  const base = makeProject(overrides);
  return { ...base, financials: { ...base.financials, plannedCostByStage, actualCostByStage } };
}

describe('calculateBudgetVariance', () => {
  it('has nothing to say without a plan and an actual for the same stage', () => {
    expect(calculateBudgetVariance(makeProject())).toMatchObject({ projectId: 'proj-1', status: 'no-data', totalPlanned: null, variancePercent: null });
    expect(calculateBudgetVariance(project({ development: 100_000 }, {}, { stage: 'testing' })).status).toBe('no-data');
    expect(calculateBudgetVariance(project({ development: 0 }, { development: 5_000 }, { stage: 'testing' })).status).toBe('no-data');
  });

  it.each([
    [104_000, 'on-budget', 4],
    [105_000, 'on-budget', 5],
    [110_000, 'over-budget', 10],
    [95_000, 'on-budget', -5],
    [90_000, 'under-budget', -10],
  ])('reads %i dollars spent on a finished stage planned at 100,000 as %s', (actual, status, percent) => {
    const variance = calculateBudgetVariance(project({ development: 100_000 }, { development: actual }, { stage: 'testing', gateNumber: 4 }));
    expect(variance).toMatchObject({ status, varianceAbsolute: actual - 100_000, stages: ['development'] });
    expect(variance.variancePercent).toBeCloseTo(percent);
  });

  it('does not let unspent money in the current stage hide an overrun in the one before', () => {
    // Development ran 12.5% over; Testing has spent $210K of $500K so far.
    const variance = calculateBudgetVariance(
      project({ development: 1_200_000, testing: 500_000 }, { development: 1_350_000, testing: 210_000 }, { stage: 'testing', gateNumber: 4 }),
    );
    expect(variance).toMatchObject({ status: 'over-budget', totalPlanned: 1_200_000, totalActual: 1_350_000, stages: ['development'] });
    expect(variance.variancePercent).toBeCloseTo(12.5);
  });

  it('counts the current stage once it has spent more than its whole plan', () => {
    expect(calculateBudgetVariance(project({ development: 1_800_000 }, { development: 1_700_000 })).status).toBe('no-data');
    const over = calculateBudgetVariance(project({ development: 1_800_000 }, { development: 2_350_000 }));
    expect(over).toMatchObject({ status: 'over-budget', stages: ['development'] });
  });

  it('compares every stage of a completed project, the one it ended in too', () => {
    const variance = calculateBudgetVariance(
      project({ development: 100, launch: 100 }, { development: 100, launch: 50 }, { stage: 'launch', gateNumber: 5, status: 'completed' }),
    );
    expect(variance).toMatchObject({ stages: ['development', 'launch'], totalActual: 150 });
  });
});
