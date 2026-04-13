import { produce } from 'immer';
import type { StateCreator } from 'zustand';
import { calculateAllForScenario } from '@/lib/prism-calculations';
import type { CashFlow, PrismEvaluation, Rater, Scenario } from '@/types/prism';
import type { AppStore } from './index';

export interface LegacyPrismRaterScoreUpdate {
  subFactorId: string;
  score: number;
}

export interface LegacyPrismFinancialsUpdate {
  financials: Scenario['financials'];
}

export interface PrismSlice {
  currentEvaluation: PrismEvaluation | null;
  startEvaluation: (evaluation: PrismEvaluation) => void;
  clearEvaluation: () => void;
  setActiveScenario: (scenarioId: string) => void;
  addScenario: (scenario: Scenario) => void;
  addRater: (scenarioId: string, rater: Rater) => void;
  setScenarioMode: (scenarioId: string, mode: Scenario['evaluationMode']) => void;
  updateRaterScore: (scenarioId: string, raterId: string, subFactorId: string, score: number) => void;
  updateRaterScoresBatch: (
    scenarioId: string,
    raterId: string,
    updates: LegacyPrismRaterScoreUpdate[],
  ) => void;
  updateScenarioFinancials: (scenarioId: string, patch: Partial<Scenario['financials']>) => void;
  replaceScenarioFinancials: (scenarioId: string, financials: Scenario['financials']) => void;
  addCashFlow: (scenarioId: string, cashFlow: CashFlow) => void;
  updateCashFlow: (scenarioId: string, cashFlowId: string, patch: Partial<CashFlow>) => void;
  removeCashFlow: (scenarioId: string, cashFlowId: string) => void;
}

export const createPrismSlice: StateCreator<AppStore, [], [], PrismSlice> = (set) => ({
  currentEvaluation: null,

  startEvaluation: (evaluation) => set({ currentEvaluation: evaluation }),
  clearEvaluation: () => set({ currentEvaluation: null }),

  setActiveScenario: (scenarioId) =>
    set(
      produce((state: PrismSlice) => {
        if (state.currentEvaluation) {
          state.currentEvaluation.activeScenarioId = scenarioId;
        }
      }),
    ),

  addScenario: (scenario) =>
    set(
      produce((state: PrismSlice) => {
        if (!state.currentEvaluation) {
          return;
        }

        state.currentEvaluation.scenarios.push({
          ...scenario,
          calculations: calculateAllForScenario(scenario),
        });
        state.currentEvaluation.activeScenarioId = scenario.scenarioId;
      }),
    ),

  addRater: (scenarioId, rater) =>
    set(
      produce((state: PrismSlice) => {
        if (!state.currentEvaluation) {
          return;
        }

        const scenario = state.currentEvaluation.scenarios.find(
          (candidate) => candidate.scenarioId === scenarioId,
        );

        if (scenario) {
          scenario.raters.push(rater);
          scenario.calculations = calculateAllForScenario(scenario);
        }
      }),
    ),

  setScenarioMode: (scenarioId, mode) =>
    set(
      produce((state: PrismSlice) => {
        if (!state.currentEvaluation) {
          return;
        }

        const scenario = state.currentEvaluation.scenarios.find(
          (candidate) => candidate.scenarioId === scenarioId,
        );

        if (scenario) {
          scenario.evaluationMode = mode;
        }
      }),
    ),

  updateRaterScore: (scenarioId, raterId, subFactorId, score) =>
    set(
      produce((state: PrismSlice) => {
        if (!state.currentEvaluation) {
          return;
        }

        const scenario = state.currentEvaluation.scenarios.find(
          (candidate) => candidate.scenarioId === scenarioId,
        );

        if (!scenario) {
          return;
        }

        const rater = scenario.raters.find((candidate) => candidate.id === raterId);

        if (rater) {
          rater.scores[subFactorId] = score;
          scenario.calculations = calculateAllForScenario(scenario);
        }
      }),
    ),

  updateRaterScoresBatch: (scenarioId, raterId, updates) =>
    set(
      produce((state: PrismSlice) => {
        if (!state.currentEvaluation || updates.length === 0) {
          return;
        }

        const scenario = state.currentEvaluation.scenarios.find(
          (candidate) => candidate.scenarioId === scenarioId,
        );

        if (!scenario) {
          return;
        }

        const rater = scenario.raters.find((candidate) => candidate.id === raterId);

        if (rater) {
          for (const update of updates) {
            rater.scores[update.subFactorId] = update.score;
          }
          scenario.calculations = calculateAllForScenario(scenario);
        }
      }),
    ),

  updateScenarioFinancials: (scenarioId, patch) =>
    set(
      produce((state: PrismSlice) => {
        if (!state.currentEvaluation) {
          return;
        }

        const scenario = state.currentEvaluation.scenarios.find(
          (candidate) => candidate.scenarioId === scenarioId,
        );

        if (scenario) {
          scenario.financials = {
            ...scenario.financials,
            ...patch,
          };
          scenario.calculations = calculateAllForScenario(scenario);
        }
      }),
    ),

  replaceScenarioFinancials: (scenarioId, financials) =>
    set(
      produce((state: PrismSlice) => {
        if (!state.currentEvaluation) {
          return;
        }

        const scenario = state.currentEvaluation.scenarios.find(
          (candidate) => candidate.scenarioId === scenarioId,
        );

        if (scenario) {
          scenario.financials = financials;
          scenario.calculations = calculateAllForScenario(scenario);
        }
      }),
    ),

  addCashFlow: (scenarioId, cashFlow) =>
    set(
      produce((state: PrismSlice) => {
        if (!state.currentEvaluation) {
          return;
        }

        const scenario = state.currentEvaluation.scenarios.find(
          (candidate) => candidate.scenarioId === scenarioId,
        );

        if (scenario) {
          scenario.financials.cashFlows.push(cashFlow);
          scenario.calculations = calculateAllForScenario(scenario);
        }
      }),
    ),

  updateCashFlow: (scenarioId, cashFlowId, patch) =>
    set(
      produce((state: PrismSlice) => {
        if (!state.currentEvaluation) {
          return;
        }

        const scenario = state.currentEvaluation.scenarios.find(
          (candidate) => candidate.scenarioId === scenarioId,
        );

        const cashFlow = scenario?.financials.cashFlows.find((candidate) => candidate.id === cashFlowId);

        if (scenario && cashFlow) {
          Object.assign(cashFlow, patch);
          scenario.calculations = calculateAllForScenario(scenario);
        }
      }),
    ),

  removeCashFlow: (scenarioId, cashFlowId) =>
    set(
      produce((state: PrismSlice) => {
        if (!state.currentEvaluation) {
          return;
        }

        const scenario = state.currentEvaluation.scenarios.find(
          (candidate) => candidate.scenarioId === scenarioId,
        );

        if (scenario) {
          scenario.financials.cashFlows = scenario.financials.cashFlows.filter(
            (candidate) => candidate.id !== cashFlowId,
          );
          scenario.calculations = calculateAllForScenario(scenario);
        }
      }),
    ),
});
