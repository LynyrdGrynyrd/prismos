import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLegacyPrismFinancialSession } from '../use-legacy-prism-financial-session';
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

describe('useLegacyPrismFinancialSession', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useStore.setState({
      currentEvaluation: BASE_EVALUATION,
      replaceScenarioFinancials: vi.fn(),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reflects optimistic financial edits before the batched store flush runs', () => {
    const { result } = renderHook(() => useLegacyPrismFinancialSession('scenario-1'));

    act(() => {
      result.current.handleUpdate({ developmentCost: 125_000 });
    });

    expect(result.current.financials?.developmentCost).toBe(125_000);
    expect(result.current.calculations.ecv).not.toBe(BASE_SCENARIO.calculations.ecv);

    const replaceScenarioFinancials = useStore.getState().replaceScenarioFinancials as ReturnType<typeof vi.fn>;
    expect(replaceScenarioFinancials).not.toHaveBeenCalled();
  });

  it('flushes multiple financial edits through one store update', () => {
    const { result } = renderHook(() => useLegacyPrismFinancialSession('scenario-1'));

    act(() => {
      result.current.handleUpdate({ developmentCost: 125_000 });
      result.current.handleUpdate({ discountRate: 12 });
      result.current.handleAddCashFlow({ id: 'cf-2', year: 2, value: 250_000 });
    });

    const replaceScenarioFinancials = useStore.getState().replaceScenarioFinancials as ReturnType<typeof vi.fn>;
    expect(replaceScenarioFinancials).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(replaceScenarioFinancials).toHaveBeenCalledTimes(1);
    expect(replaceScenarioFinancials).toHaveBeenCalledWith('scenario-1', {
      developmentCost: 125_000,
      commercializationCost: 50_000,
      discountRate: 12,
      cashFlows: [
        { id: 'cf-1', year: 1, value: 500_000 },
        { id: 'cf-2', year: 2, value: 250_000 },
      ],
    });
  });
});
