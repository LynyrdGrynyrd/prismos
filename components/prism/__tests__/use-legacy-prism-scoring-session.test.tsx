import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLegacyPrismScoringSession } from '../use-legacy-prism-scoring-session';
import { useStore } from '@/store';
import type { PrismEvaluation, Scenario } from '@/types/prism';

const BASE_SCENARIO: Scenario = {
  scenarioId: 'scenario-1',
  name: 'Base Case',
  evaluationMode: 'individual',
  raters: [
    {
      id: 'rater-1',
      name: 'Primary Rater',
      type: 'human',
      scores: {},
    },
  ],
  financials: {
    developmentCost: 100_000,
    commercializationCost: 50_000,
    discountRate: 10,
    cashFlows: [{ id: 'cf-1', year: 1, value: 500_000 }],
  },
  calculations: {
    mainScores: {},
    totalScore: 0,
    ps: 0,
    pv: 0,
    ecv: 0,
  },
};

const BASE_EVALUATION: PrismEvaluation = {
  id: 'eval-1',
  evaluationDate: '2026-01-01T00:00:00.000Z',
  triggeredBy: 'gate-review',
  scenarios: [BASE_SCENARIO],
  activeScenarioId: 'scenario-1',
};

describe('useLegacyPrismScoringSession', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useStore.setState({
      currentEvaluation: BASE_EVALUATION,
      updateRaterScoresBatch: vi.fn(),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reflects optimistic score changes before the batched store flush runs', () => {
    const { result } = renderHook(() => useLegacyPrismScoringSession('scenario-1', 'rater-1'));

    act(() => {
      result.current.handleScoreChange('PA1', 8);
    });

    expect(result.current.scores.PA1).toBe(8);
    expect(result.current.calculations.totalScore).toBeGreaterThan(0);
  });

  it('flushes multiple quick edits through one batched store action', () => {
    const { result } = renderHook(() => useLegacyPrismScoringSession('scenario-1', 'rater-1'));

    act(() => {
      result.current.handleScoreChange('PA1', 5);
      result.current.handleScoreChange('PA1', 9);
      result.current.handleScoreChange('MA1', 7);
    });

    const batchUpdate = useStore.getState().updateRaterScoresBatch as ReturnType<typeof vi.fn>;
    expect(batchUpdate).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(250);
    });

    expect(batchUpdate).toHaveBeenCalledTimes(1);
    expect(batchUpdate).toHaveBeenCalledWith('scenario-1', 'rater-1', [
      { subFactorId: 'PA1', score: 9 },
      { subFactorId: 'MA1', score: 7 },
    ]);
  });
});
