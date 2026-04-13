'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/shallow';
import { calculateAllForScenario } from '@/lib/prism-calculations';
import { useStore } from '@/store';
import type { Calculations } from '@/types/prism';
import type { LegacyPrismRaterScoreUpdate } from '@/store/prism-slice';

const SCORE_FLUSH_DEBOUNCE_MS = 250;

const EMPTY_CALCULATIONS: Calculations = {
  mainScores: {},
  totalScore: 0,
  ps: 0,
  pv: 0,
  ecv: 0,
};

export function useLegacyPrismScoringSession(scenarioId: string, activeRaterId: string | null) {
  const { evaluation, updateRaterScoresBatch } = useStore(
    useShallow((state) => ({
      evaluation: state.currentEvaluation,
      updateRaterScoresBatch: state.updateRaterScoresBatch,
    })),
  );

  const scenario = useMemo(
    () => evaluation?.scenarios.find((candidate) => candidate.scenarioId === scenarioId) ?? null,
    [evaluation, scenarioId],
  );
  const rater = scenario?.raters.find((candidate) => candidate.id === activeRaterId) ?? scenario?.raters[0] ?? null;
  const raterId = rater?.id ?? null;

  const [pendingScores, setPendingScores] = useState<Record<string, LegacyPrismRaterScoreUpdate>>({});
  const pendingScoresRef = useRef(pendingScores);
  const raterIdRef = useRef(raterId);
  const previousRaterIdRef = useRef(raterId);

  useEffect(() => {
    pendingScoresRef.current = pendingScores;
  }, [pendingScores]);

  useEffect(() => {
    raterIdRef.current = raterId;
  }, [raterId]);

  useEffect(() => {
    const previousRaterId = previousRaterIdRef.current;
    if (previousRaterId && previousRaterId !== raterId) {
      const updates = Object.values(pendingScoresRef.current);
      if (updates.length > 0) {
        updateRaterScoresBatch(scenarioId, previousRaterId, updates);
        setPendingScores({});
      }
    }

    previousRaterIdRef.current = raterId;
  }, [raterId, scenarioId, updateRaterScoresBatch]);

  const scores = useMemo(() => {
    const nextScores = { ...(rater?.scores ?? {}) };
    for (const update of Object.values(pendingScores)) {
      nextScores[update.subFactorId] = update.score;
    }
    return nextScores;
  }, [pendingScores, rater?.scores]);

  const calculations = useMemo(() => {
    if (!scenario || !raterId || Object.keys(pendingScores).length === 0) {
      return scenario?.calculations ?? EMPTY_CALCULATIONS;
    }

    const optimisticScenario = structuredClone(scenario);
    const optimisticRater = optimisticScenario.raters.find((candidate) => candidate.id === raterId);

    if (!optimisticRater) {
      return scenario.calculations;
    }

    for (const update of Object.values(pendingScores)) {
      optimisticRater.scores[update.subFactorId] = update.score;
    }

    return calculateAllForScenario(optimisticScenario);
  }, [pendingScores, raterId, scenario]);

  const handleScoreChange = useCallback((subFactorId: string, score: number) => {
    if (!raterId) return;

    setPendingScores((current) => ({
      ...current,
      [subFactorId]: { subFactorId, score },
    }));
  }, [raterId]);

  useEffect(() => {
    if (!raterId) return;

    const updates = Object.values(pendingScores);
    if (updates.length === 0) return;

    const timeoutId = window.setTimeout(() => {
      updateRaterScoresBatch(scenarioId, raterId, updates);
      setPendingScores((current) => {
        const next = { ...current };
        for (const update of updates) {
          delete next[update.subFactorId];
        }
        return next;
      });
    }, SCORE_FLUSH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [pendingScores, raterId, scenarioId, updateRaterScoresBatch]);

  useEffect(() => {
    return () => {
      const finalRaterId = raterIdRef.current;
      const updates = Object.values(pendingScoresRef.current);
      if (!finalRaterId || updates.length === 0) return;
      updateRaterScoresBatch(scenarioId, finalRaterId, updates);
    };
  }, [scenarioId, updateRaterScoresBatch]);

  return {
    calculations,
    handleScoreChange,
    rater,
    scenario,
    scores,
  };
}
