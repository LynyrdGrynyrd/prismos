'use client';

import { useCallback, useMemo, useState } from 'react';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/composition/store';
import { PRISM_CRITERIA_VERSION, currentEvaluation, isPrismComplete, isScored } from '@/modules/projects/model';
import type { PrismCalculations, PrismEvaluationModel, PrismRater } from '@/modules/projects/model';
import { allows, type UserRole } from '@/platform/auth/permissions';

const EMPTY_CALCULATIONS: PrismCalculations = {
  mainScores: {},
  scoredCriteria: 0,
  totalScore: null,
  ps: null,
  psModel: 'lookup',
};

type Viewer = { id: string; name: string } | null;

/**
 * The rater this person scores as. A signed-in member is their own; a director without one goes on
 * with the first rater nobody owns, whose scores came from before accounts (the server takes that
 * from no other role). localStorage mode has one person, the first rater.
 */
function ownRater(evaluation: PrismEvaluationModel, viewer: Viewer, role: UserRole | null): PrismRater | undefined {
  if (!viewer) return evaluation.raters[0];
  const humans = evaluation.raters.filter((rater) => rater.type === 'human');
  const own = humans.find((rater) => rater.userId === viewer.id);
  return own ?? (allows(role, 'edit:projects') ? humans.find((rater) => rater.userId === undefined) : undefined);
}

const newRater = (viewer: Viewer): PrismRater => ({
  id: crypto.randomUUID(),
  type: 'human',
  ...(viewer ? { name: viewer.name, userId: viewer.id } : { name: 'Primary Rater' }),
});

export function usePrismScoringSession(projectId: string) {
  const { prismProjects, viewer, viewerRole, createEvaluation, addPrismRaterWithScores, updatePrismRaterScoresBatch } = useStore(
    useShallow((state) => ({
      prismProjects: state.prismProjects,
      viewer: state.viewer,
      viewerRole: state.viewerRole,
      createEvaluation: state.createEvaluation,
      addPrismRaterWithScores: state.addPrismRaterWithScores,
      updatePrismRaterScoresBatch: state.updatePrismRaterScoresBatch,
    })),
  );

  const project = useMemo(
    () => prismProjects.find((candidate) => candidate.id === projectId),
    [prismProjects, projectId],
  );

  const activeEvalId = (project && currentEvaluation(project)?.id) ?? null;


  const evaluation = useMemo(
    () => project?.prismEvaluations.find((candidate) => candidate.id === activeEvalId) ?? null,
    [project, activeEvalId],
  );

  const raterId = (evaluation && ownRater(evaluation, viewer, viewerRole)?.id) ?? null;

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
      const latest = currentEvaluation(projectCandidate);
      if (!latest || !isPrismComplete(latest.calculations)) continue;
      for (const [criterionId, score] of Object.entries(latest.calculations.mainScores)) {
        if (!result[criterionId]) result[criterionId] = [];
        result[criterionId].push(score);
      }
    }
    return result;
  }, [prismProjects, projectId]);

  // The first score, AI rater or group session makes the project's first evaluation: a visit writes
  // nothing (D-01). It reads the store, not this render: Radix Tabs calls onValueChange on mousedown
  // and again on focus, before React re-renders, and a second evaluation would follow.
  const ensureEvaluation = useCallback((): { evalId: string; raterId: string | null } | null => {
    const live = useStore.getState().prismProjects.find((candidate) => candidate.id === projectId);
    if (!live) return null;
    const existing = currentEvaluation(live);
    if (existing) return { evalId: existing.id, raterId: ownRater(existing, viewer, viewerRole)?.id ?? null };
    const now = new Date().toISOString();
    const newEval: PrismEvaluationModel = {
      id: crypto.randomUUID(),
      projectId,
      name: 'Initial Evaluation',
      mode: 'individual',
      raters: [newRater(viewer)],
      raterScores: [],
      calculations: EMPTY_CALCULATIONS,
      criteriaVersion: PRISM_CRITERIA_VERSION,
      createdAt: now,
      updatedAt: now,
    };
    createEvaluation(projectId, newEval);
    return { evalId: newEval.id, raterId: newEval.raters[0]!.id };
  }, [createEvaluation, projectId, viewer, viewerRole]);

  // A member's first score on an evaluation others have scored adds their own entry to it.
  const ensureRater = useCallback((): { evalId: string; raterId: string } | null => {
    const target = ensureEvaluation();
    if (!target) return null;
    if (target.raterId) return { evalId: target.evalId, raterId: target.raterId };
    if (!viewer) return null;
    const rater = newRater(viewer);
    addPrismRaterWithScores(projectId, target.evalId, rater, { raterId: rater.id, criterionScores: [] });
    return { evalId: target.evalId, raterId: rater.id };
  }, [addPrismRaterWithScores, ensureEvaluation, projectId, viewer]);

  // The last score change, and the score it replaced (null: none), so a tap can be taken back (UX review, 2026-12-15).
  const [lastChange, setLastChange] = useState<{ criterionId: string; subFactorId: string; previous: number | null } | null>(null);

  // The store write is synchronous (it recalculates the evaluation); the DAL queue debounces the save.
  const handleScoreChange = useCallback(
    (criterionId: string, subFactorId: string, score: number) => {
      const target = ensureRater();
      if (!target) return;
      setLastChange({ criterionId, subFactorId, previous: scores[subFactorId] ?? null });
      updatePrismRaterScoresBatch(projectId, target.evalId, target.raterId, [{ criterionId, subFactorId, score }]);
    },
    [ensureRater, projectId, scores, updatePrismRaterScoresBatch],
  );

  // Puts back the score the last change replaced, through the same write, so it saves like any score.
  const undo = useCallback(() => {
    const target = ensureEvaluation();
    if (!lastChange || !target?.raterId) return;
    const { criterionId, subFactorId, previous } = lastChange;
    updatePrismRaterScoresBatch(projectId, target.evalId, target.raterId, [{ criterionId, subFactorId, score: previous }]);
    setLastChange(null);
  }, [ensureEvaluation, lastChange, projectId, updatePrismRaterScoresBatch]);

  return {
    activeEvalId,
    calculations,
    ensureEvaluation,
    // Scores given against the sub-factor wording before Cooper's carry no version (P-14); an
    // evaluation with no scores yet takes the version with its first one.
    earlierWordingUpdatedAt:
      evaluation && evaluation.criteriaVersion === undefined && isScored(evaluation) ? evaluation.updatedAt : undefined,
    handleScoreChange,
    canUndo: lastChange !== null,
    undo,
    portfolioScores,
    project,
    scores,
  };
}
