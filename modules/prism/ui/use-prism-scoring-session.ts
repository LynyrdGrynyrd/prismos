'use client';

import { useCallback, useEffect, useMemo } from 'react';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/composition/store';
import { PRISM_CRITERIA } from '@/modules/prism/model/prism-criteria';
import type { PrismEvaluationModel } from '@/modules/projects/model';

const EMPTY_CALCULATIONS = {
  mainScores: Object.fromEntries(PRISM_CRITERIA.map((criterion) => [criterion.id, 0])),
  totalScore: 0,
  ps: 0,
  psModel: 'lookup' as const,
};

export function usePrismScoringSession(projectId: string) {
  const { prismProjects, createEvaluation, updatePrismRaterScoresBatch } = useStore(
    useShallow((state) => ({
      prismProjects: state.prismProjects,
      createEvaluation: state.createEvaluation,
      updatePrismRaterScoresBatch: state.updatePrismRaterScoresBatch,
    })),
  );

  const project = useMemo(
    () => prismProjects.find((candidate) => candidate.id === projectId),
    [prismProjects, projectId],
  );

  const activeEvalId = project?.prismEvaluations[0]?.id ?? null;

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
    }
  }, [project, projectId, createEvaluation]);

  const evaluation = useMemo(
    () => project?.prismEvaluations.find((candidate) => candidate.id === activeEvalId) ?? null,
    [project, activeEvalId],
  );

  const raterId = evaluation?.raters[0]?.id ?? null;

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
    return flatScores;
  }, [evaluation, raterId]);

  const calculations = evaluation?.calculations ?? EMPTY_CALCULATIONS;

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

  // The store write is synchronous (it recalculates the evaluation); the DAL queue debounces the save.
  const handleScoreChange = useCallback(
    (criterionId: string, subFactorId: string, score: number) => {
      if (!activeEvalId || !raterId) return;
      updatePrismRaterScoresBatch(projectId, activeEvalId, raterId, [{ criterionId, subFactorId, score }]);
    },
    [activeEvalId, projectId, raterId, updatePrismRaterScoresBatch],
  );

  return {
    activeEvalId,
    calculations,
    handleScoreChange,
    portfolioScores,
    project,
    scores,
  };
}
