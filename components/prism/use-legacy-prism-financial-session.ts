'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/shallow';
import { calculateAllForScenario } from '@/lib/prism-calculations';
import { useStore } from '@/store';
import type { Calculations, Scenario } from '@/types/prism';

const FINANCIAL_FLUSH_DEBOUNCE_MS = 300;

const EMPTY_CALCULATIONS: Calculations = {
  mainScores: {},
  totalScore: 0,
  ps: 0,
  pv: 0,
  ecv: 0,
};

export function useLegacyPrismFinancialSession(scenarioId: string) {
  const { evaluation, replaceScenarioFinancials } = useStore(
    useShallow((state) => ({
      evaluation: state.currentEvaluation,
      replaceScenarioFinancials: state.replaceScenarioFinancials,
    })),
  );

  const scenario = useMemo(
    () => evaluation?.scenarios.find((candidate) => candidate.scenarioId === scenarioId) ?? null,
    [evaluation, scenarioId],
  );

  const [pendingFinancials, setPendingFinancials] = useState<Scenario['financials'] | null>(null);
  const pendingFinancialsRef = useRef<Scenario['financials'] | null>(pendingFinancials);

  useEffect(() => {
    pendingFinancialsRef.current = pendingFinancials;
  }, [pendingFinancials]);

  useEffect(() => {
    if (!scenario) {
      setPendingFinancials(null);
      return;
    }

    setPendingFinancials((current) => {
      if (!current) {
        return null;
      }

      if (areFinancialsEqual(current, scenario.financials)) {
        return null;
      }

      return current;
    });
  }, [scenario]);

  const financials = pendingFinancials ?? scenario?.financials ?? null;

  const calculations = useMemo(() => {
    if (!scenario || !financials) {
      return scenario?.calculations ?? EMPTY_CALCULATIONS;
    }

    if (!pendingFinancials) {
      return scenario.calculations;
    }

    return calculateAllForScenario({
      ...scenario,
      financials,
    });
  }, [financials, pendingFinancials, scenario]);

  const flushPendingFinancials = useCallback(() => {
    const nextFinancials = pendingFinancialsRef.current;
    if (!scenario || !nextFinancials || areFinancialsEqual(nextFinancials, scenario.financials)) {
      return;
    }

    replaceScenarioFinancials(scenarioId, nextFinancials);
    pendingFinancialsRef.current = null;
    setPendingFinancials(null);
  }, [replaceScenarioFinancials, scenario, scenarioId]);

  const mergeFinancials = useCallback((updater: (current: Scenario['financials']) => Scenario['financials']) => {
    if (!scenario) return;

    setPendingFinancials((current) => updater(current ?? scenario.financials));
  }, [scenario]);

  const handleUpdate = useCallback((patch: Partial<Scenario['financials']>) => {
    mergeFinancials((current) => ({
      ...current,
      ...patch,
    }));
  }, [mergeFinancials]);

  const handleAddCashFlow = useCallback((cashFlow: Scenario['financials']['cashFlows'][number]) => {
    mergeFinancials((current) => ({
      ...current,
      cashFlows: [...current.cashFlows, cashFlow],
    }));
  }, [mergeFinancials]);

  const handleUpdateCashFlow = useCallback((cashFlowId: string, patch: Partial<Scenario['financials']['cashFlows'][number]>) => {
    mergeFinancials((current) => ({
      ...current,
      cashFlows: current.cashFlows.map((candidate) =>
        candidate.id === cashFlowId ? { ...candidate, ...patch } : candidate),
    }));
  }, [mergeFinancials]);

  const handleRemoveCashFlow = useCallback((cashFlowId: string) => {
    mergeFinancials((current) => ({
      ...current,
      cashFlows: current.cashFlows.filter((candidate) => candidate.id !== cashFlowId),
    }));
  }, [mergeFinancials]);

  useEffect(() => {
    if (!pendingFinancials) return;

    const timeoutId = window.setTimeout(() => {
      flushPendingFinancials();
    }, FINANCIAL_FLUSH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [flushPendingFinancials, pendingFinancials]);

  useEffect(() => {
    return () => {
      flushPendingFinancials();
    };
  }, [flushPendingFinancials]);

  return {
    calculations,
    financials,
    handleAddCashFlow,
    handleRemoveCashFlow,
    handleUpdate,
    handleUpdateCashFlow,
    scenario,
  };
}

function areFinancialsEqual(left: Scenario['financials'], right: Scenario['financials']): boolean {
  return (
    left.developmentCost === right.developmentCost &&
    left.commercializationCost === right.commercializationCost &&
    left.discountRate === right.discountRate &&
    JSON.stringify(left.cashFlows) === JSON.stringify(right.cashFlows)
  );
}
