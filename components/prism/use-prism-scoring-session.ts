'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/shallow';
import { calculateAllPrism } from '@/lib/prism-calculator';
import { applyPrismRaterScoreUpdates, type PrismRaterScoreUpdate } from '@/lib/prism-score-updates';
import { useStore } from '@/store';
import { PRISM_CRITERIA } from '@/types/prism-criteria';
import type { PrismEvaluationModel } from '@/types/prism-evaluation';

const EMPTY_CALCULATIONS = {
  mainScores: Object.fromEntries(PRISM_CRITERIA.map((criterion) => [criterion.id, 0])),
  totalScore: 0,
  ps: 0,
  psModel: 'lookup' as const,
};

export function usePrismScoringSession(projectId: string) {
  const { prismProjects, createEvaluation, psModel, updatePrismRaterScoresBatch } = useStore(
    useShallow((state) => ({
      prismProjects: state.prismProjects,
      createEvaluation: state.createEvaluation,
      psModel: state.portfolioSettings.psModel,
      updatePrismRaterScoresBatch: state.updatePrismRaterScoresBatch,
    })),
  );

  const project = useMemo(
    () => prismProjects.find((candidate) => candidate.id === projectId),
    [prismProjects, projectId],
  );

  const [activeEvalId, setActiveEvalId] = useState<string | null>(null);

  useEffect(() => {
    if (!project) return;

    if (project.prismEvaluations.length === 0) {
      const now = new Date().toISOString();
      const raterId = crypto.randomUUID();
      const evalId = crypto.randomUUID();

      const newEval: PrismEvaluationModel = {
        id: evalId,
        projectId,
        name: 'Initial Evaluation',
        mode: 'individual',
        raters: [{ id: raterId, name: 'Primary Rater', type: 'human' }],
        raterScores: [],
        calculations: EMPTY_CALCULATIONS,
        createdAt: now,
        updatedAt: now,
      };
      createEvaluation(projectId, newEval);
      setActiveEvalId(evalId);
      return;
    }

    setActiveEvalId(project.prismEvaluations[0].id);
  }, [project, projectId, createEvaluation]);

  const evaluation = useMemo(
    () => project?.prismEvaluations.find((candidate) => candidate.id === activeEvalId) ?? null,
    [project, activeEvalId],
  );

  const raterId = evaluation?.raters[0]?.id ?? null;
  const [pendingScores, setPendingScores] = useState<Record<string, PrismRaterScoreUpdate>>({});
  const pendingScoresRef = useRef(pendingScores);
  const activeEvalIdRef = useRef(activeEvalId);
  const raterIdRef = useRef(raterId);

  useEffect(() => {
    pendingScoresRef.current = pendingScores;
  }, [pendingScores]);

  useEffect(() => {
    activeEvalIdRef.current = activeEvalId;
  }, [activeEvalId]);

  useEffect(() => {
    raterIdRef.current = raterId;
  }, [raterId]);

  const scores: Record<string, number | null> = useMemo(() => {
    if (!evaluation || !raterId) return {};
    const raterScoreSet = evaluation.raterScores.find((raterScore) => raterScore.raterId === raterId);
    const flatScores: Record<string, number | null> = {};
    if (raterScoreSet) {
      for (const criterionScore of raterScoreSet.criterionScores) {
        for (const subFactorScore of criterionScore.subFactorScores) {
          flatScores[subFactorScore.subFactorId] = subFactorScore.score;
        }
      }
    }
    for (const pending of Object.values(pendingScores)) {
      flatScores[pending.subFactorId] = pending.score;
    }
    return flatScores;
  }, [evaluation, pendingScores, raterId]);

  const calculations = useMemo(() => {
    if (!evaluation || !raterId || Object.keys(pendingScores).length === 0) {
      return evaluation?.calculations ?? EMPTY_CALCULATIONS;
    }

    const optimisticEvaluation = structuredClone(evaluation);
    applyPrismRaterScoreUpdates(optimisticEvaluation, raterId, Object.values(pendingScores));
    return calculateAllPrism(optimisticEvaluation, psModel);
  }, [evaluation, pendingScores, psModel, raterId]);

  const portfolioScores: Record<string, number[]> = useMemo(() => {
    const result: Record<string, number[]> = {};
    for (const projectCandidate of prismProjects) {
      if (projectCandidate.id === projectId) continue;
      const latest = projectCandidate.prismEvaluations[projectCandidate.prismEvaluations.length - 1];
      if (!latest) continue;
      for (const [criterionId, score] of Object.entries(latest.calculations.mainScores)) {
        if (!result[criterionId]) result[criterionId] = [];
        result[criterionId].push(score);
      }
    }
    return result;
  }, [prismProjects, projectId]);

  const handleScoreChange = useCallback(
    (criterionId: string, subFactorId: string, score: number) => {
      if (!activeEvalId || !raterId) return;
      setPendingScores((current) => ({
        ...current,
        [subFactorId]: { criterionId, subFactorId, score },
      }));
    },
    [activeEvalId, raterId],
  );

  useEffect(() => {
    if (!activeEvalId || !raterId) return;

    const updates = Object.values(pendingScores);
    if (updates.length === 0) return;

    const timeoutId = window.setTimeout(() => {
      updatePrismRaterScoresBatch(projectId, activeEvalId, raterId, updates);
      setPendingScores((current) => {
        const next = { ...current };
        for (const update of updates) {
          delete next[update.subFactorId];
        }
        return next;
      });
    }, 250);

    return () => window.clearTimeout(timeoutId);
  }, [activeEvalId, pendingScores, projectId, raterId, updatePrismRaterScoresBatch]);

  useEffect(() => {
    return () => {
      const finalEvalId = activeEvalIdRef.current;
      const finalRaterId = raterIdRef.current;
      const updates = Object.values(pendingScoresRef.current);
      if (!finalEvalId || !finalRaterId || updates.length === 0) return;
      updatePrismRaterScoresBatch(projectId, finalEvalId, finalRaterId, updates);
    };
  }, [projectId, updatePrismRaterScoresBatch]);

  return {
    activeEvalId,
    calculations,
    handleScoreChange,
    portfolioScores,
    project,
    scores,
  };
}
