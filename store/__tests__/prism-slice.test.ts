import { describe, it, expect, beforeEach } from 'vitest';
import { useStore } from '../index';
import type { PrismEvaluation, Scenario, Rater, CashFlow } from '@/types/prism';

const BASE_CALCULATIONS = {
  mainScores: {},
  totalScore: 0,
  ps: 0,
  pv: 0,
  ecv: 0,
};

const BASE_FINANCIALS = {
  developmentCost: 100_000,
  commercializationCost: 50_000,
  discountRate: 10,
  cashFlows: [],
};

const BASE_SCENARIO: Scenario = {
  scenarioId: 'scenario-1',
  name: 'Base Case',
  evaluationMode: 'individual',
  raters: [],
  financials: BASE_FINANCIALS,
  calculations: BASE_CALCULATIONS,
};

const BASE_EVALUATION: PrismEvaluation = {
  id: 'eval-1',
  evaluationDate: '2024-01-01T00:00:00.000Z',
  triggeredBy: 'gate-review',
  scenarios: [BASE_SCENARIO],
  activeScenarioId: 'scenario-1',
};

const BASE_RATER: Rater = {
  id: 'rater-1',
  name: 'Alice',
  type: 'human',
  scores: {},
};

describe('prism-slice', () => {
  beforeEach(() => {
    useStore.setState({ currentEvaluation: null });
  });

  it('initial state is null', () => {
    expect(useStore.getState().currentEvaluation).toBeNull();
  });

  it('starts an evaluation session', () => {
    useStore.getState().startEvaluation(BASE_EVALUATION);
    expect(useStore.getState().currentEvaluation).toEqual(BASE_EVALUATION);
  });

  it('clears the evaluation session', () => {
    useStore.getState().startEvaluation(BASE_EVALUATION);
    useStore.getState().clearEvaluation();
    expect(useStore.getState().currentEvaluation).toBeNull();
  });

  it('sets active scenario', () => {
    const eval2: PrismEvaluation = {
      ...BASE_EVALUATION,
      scenarios: [
        BASE_SCENARIO,
        { ...BASE_SCENARIO, scenarioId: 'scenario-2', name: 'Optimistic' },
      ],
      activeScenarioId: 'scenario-1',
    };
    useStore.getState().startEvaluation(eval2);
    useStore.getState().setActiveScenario('scenario-2');

    expect(useStore.getState().currentEvaluation?.activeScenarioId).toBe('scenario-2');
  });

  it('setActiveScenario is a no-op without active evaluation', () => {
    useStore.getState().setActiveScenario('scenario-1');
    expect(useStore.getState().currentEvaluation).toBeNull();
  });

  it('adds a scenario and sets it as active', () => {
    useStore.getState().startEvaluation({ ...BASE_EVALUATION, scenarios: [], activeScenarioId: '' });

    const newScenario: Scenario = {
      ...BASE_SCENARIO,
      scenarioId: 'scenario-new',
      name: 'New Scenario',
    };
    useStore.getState().addScenario(newScenario);

    const state = useStore.getState().currentEvaluation!;
    expect(state.scenarios).toHaveLength(1);
    expect(state.activeScenarioId).toBe('scenario-new');
  });

  it('addScenario is a no-op without active evaluation', () => {
    useStore.getState().addScenario(BASE_SCENARIO);
    expect(useStore.getState().currentEvaluation).toBeNull();
  });

  it('adds a rater to a scenario', () => {
    useStore.getState().startEvaluation(BASE_EVALUATION);
    useStore.getState().addRater('scenario-1', BASE_RATER);

    const scenario = useStore.getState().currentEvaluation!.scenarios[0];
    expect(scenario.raters).toHaveLength(1);
    expect(scenario.raters[0].name).toBe('Alice');
  });

  it('sets scenario evaluation mode', () => {
    useStore.getState().startEvaluation(BASE_EVALUATION);
    useStore.getState().setScenarioMode('scenario-1', 'group');

    const scenario = useStore.getState().currentEvaluation!.scenarios[0];
    expect(scenario.evaluationMode).toBe('group');
  });

  it('updates rater score and recalculates', () => {
    useStore.getState().startEvaluation(BASE_EVALUATION);
    useStore.getState().addRater('scenario-1', BASE_RATER);
    useStore.getState().updateRaterScore('scenario-1', 'rater-1', 'PA1', 8);

    const scenario = useStore.getState().currentEvaluation!.scenarios[0];
    expect(scenario.raters[0].scores['PA1']).toBe(8);
    // calculations should have been updated (mainScores populated)
    expect(scenario.calculations).toBeDefined();
  });

  it('updates multiple rater scores and recalculates once per batch', () => {
    useStore.getState().startEvaluation(BASE_EVALUATION);
    useStore.getState().addRater('scenario-1', BASE_RATER);
    useStore.getState().updateRaterScoresBatch('scenario-1', 'rater-1', [
      { subFactorId: 'PA1', score: 8 },
      { subFactorId: 'MA1', score: 7 },
    ]);

    const scenario = useStore.getState().currentEvaluation!.scenarios[0];
    expect(scenario.raters[0].scores['PA1']).toBe(8);
    expect(scenario.raters[0].scores['MA1']).toBe(7);
    expect(scenario.calculations.totalScore).toBeGreaterThan(0);
  });

  it('update rater score is no-op without active evaluation', () => {
    useStore.getState().updateRaterScore('scenario-1', 'rater-1', 'PA1', 8);
    expect(useStore.getState().currentEvaluation).toBeNull();
  });

  it('updates scenario financials', () => {
    useStore.getState().startEvaluation(BASE_EVALUATION);
    useStore.getState().updateScenarioFinancials('scenario-1', { developmentCost: 200_000 });

    const scenario = useStore.getState().currentEvaluation!.scenarios[0];
    expect(scenario.financials.developmentCost).toBe(200_000);
    expect(scenario.financials.commercializationCost).toBe(50_000);
  });

  it('replaces scenario financials and recalculates', () => {
    useStore.getState().startEvaluation(BASE_EVALUATION);
    useStore.getState().addRater('scenario-1', {
      ...BASE_RATER,
      scores: {
        PA1: 8, PA2: 7, PA3: 8,
        MA1: 7, MA2: 7, MA3: 6,
        LMS1: 6, LMS2: 6, LMS3: 6,
        LTS1: 7, LTS2: 7, LTS3: 7,
        CNL1: 8, CNL2: 8, CNL3: 7,
        TF1: 6, TF2: 6, TF3: 6,
        EF1: 5, EF2: 5,
      },
    });
    useStore.getState().replaceScenarioFinancials('scenario-1', {
      developmentCost: 150_000,
      commercializationCost: 80_000,
      discountRate: 12,
      cashFlows: [{ id: 'cf-1', year: 2, value: 600_000 }],
    });

    const scenario = useStore.getState().currentEvaluation!.scenarios[0];
    expect(scenario.financials).toEqual({
      developmentCost: 150_000,
      commercializationCost: 80_000,
      discountRate: 12,
      cashFlows: [{ id: 'cf-1', year: 2, value: 600_000 }],
    });
    expect(scenario.calculations.pv).toBeGreaterThan(0);
  });

  it('adds a cash flow', () => {
    useStore.getState().startEvaluation(BASE_EVALUATION);
    const cashFlow: CashFlow = { id: 'cf-1', year: 1, value: 500_000 };
    useStore.getState().addCashFlow('scenario-1', cashFlow);

    const scenario = useStore.getState().currentEvaluation!.scenarios[0];
    expect(scenario.financials.cashFlows).toHaveLength(1);
    expect(scenario.financials.cashFlows[0].value).toBe(500_000);
  });

  it('updates a cash flow', () => {
    useStore.getState().startEvaluation(BASE_EVALUATION);
    const cashFlow: CashFlow = { id: 'cf-1', year: 1, value: 500_000 };
    useStore.getState().addCashFlow('scenario-1', cashFlow);
    useStore.getState().updateCashFlow('scenario-1', 'cf-1', { value: 750_000 });

    const scenario = useStore.getState().currentEvaluation!.scenarios[0];
    expect(scenario.financials.cashFlows[0].value).toBe(750_000);
  });

  it('removes a cash flow', () => {
    useStore.getState().startEvaluation(BASE_EVALUATION);
    const cashFlow: CashFlow = { id: 'cf-1', year: 1, value: 500_000 };
    useStore.getState().addCashFlow('scenario-1', cashFlow);
    useStore.getState().removeCashFlow('scenario-1', 'cf-1');

    const scenario = useStore.getState().currentEvaluation!.scenarios[0];
    expect(scenario.financials.cashFlows).toHaveLength(0);
  });

  it('ECV recalculates after adding rater scores and cash flows', () => {
    useStore.getState().startEvaluation(BASE_EVALUATION);
    useStore.getState().addRater('scenario-1', {
      ...BASE_RATER,
      scores: {
        PA1: 8, PA2: 7, PA3: 8,
        MA1: 7, MA2: 7, MA3: 6,
        LMS1: 6, LMS2: 6, LMS3: 6,
        LTS1: 7, LTS2: 7, LTS3: 7,
        CNL1: 8, CNL2: 8, CNL3: 7,
        TF1: 6, TF2: 6, TF3: 6,
        EF1: 5, EF2: 5,
      },
    });
    useStore.getState().addCashFlow('scenario-1', { id: 'cf-1', year: 1, value: 1_000_000 });
    useStore.getState().updateScenarioFinancials('scenario-1', { discountRate: 10 });

    const scenario = useStore.getState().currentEvaluation!.scenarios[0];
    expect(scenario.calculations.totalScore).toBeGreaterThan(0);
    expect(scenario.calculations.ps).toBeGreaterThan(0);
    expect(scenario.calculations.pv).toBeGreaterThan(0);
    // ECV = ps/100 * pv - (devCost + commCost)
    const expectedEcv =
      (scenario.calculations.ps / 100) * scenario.calculations.pv -
      (scenario.financials.developmentCost + scenario.financials.commercializationCost);
    expect(scenario.calculations.ecv).toBeCloseTo(expectedEcv, 2);
  });
});
