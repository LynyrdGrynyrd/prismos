'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/composition/store';
import { calculateAllPrism, isUnnamed, raterLabel, raterNameError, teamRaters } from '@/modules/prism/model';
import { PRISM_CRITERIA_VERSION, currentEvaluation, isPrismComplete, isScored } from '@/modules/projects/model';
import type { PrismCalculations, PrismEvaluationModel, PrismRater } from '@/modules/projects/model';
import { REVIEWER_NAME_KEY } from '@/platform/storage/client-storage';

const EMPTY_CALCULATIONS: PrismCalculations = {
  mainScores: {},
  scoredCriteria: 0,
  totalScore: null,
  ps: null,
  psModel: 'lookup',
};

/** The card a project shows before anyone has scored it: the reviewer this browser knows, else no name. */
const NOT_STARTED = 'not-started';

export function usePrismScoringSession(projectId: string) {
  const { prismProjects, psModel, createEvaluation, updatePrismRaterScoresBatch, addPrismRaterWithScores, renamePrismRater, removePrismRater } =
    useStore(
      useShallow((state) => ({
        prismProjects: state.prismProjects,
        psModel: state.portfolioSettings.psModel,
        createEvaluation: state.createEvaluation,
        updatePrismRaterScoresBatch: state.updatePrismRaterScoresBatch,
        addPrismRaterWithScores: state.addPrismRaterWithScores,
        renamePrismRater: state.renamePrismRater,
        removePrismRater: state.removePrismRater,
      })),
    );

  const project = useMemo(
    () => prismProjects.find((candidate) => candidate.id === projectId),
    [prismProjects, projectId],
  );
  const evaluation = (project && currentEvaluation(project)) ?? null;
  const activeEvalId = evaluation?.id ?? null;

  const [reviewerName] = useState(() => (typeof window === 'undefined' ? '' : (window.localStorage.getItem(REVIEWER_NAME_KEY) ?? '').trim()));
  const raters = useMemo<PrismRater[]>(() => {
    const people = teamRaters(evaluation?.raters ?? []);
    return people.length > 0 ? people : [{ id: NOT_STARTED, name: reviewerName, type: 'human' }];
  }, [evaluation, reviewerName]);

  // Whose card is open. Every score goes to the rater the screen names, by id.
  const [chosenId, setChosenId] = useState<string | null>(null);
  const openRater = raters.find((rater) => rater.id === chosenId) ?? raters[0]!;
  const startedHere = useRef<string | null>(null);

  const scores: Record<string, number | null> = useMemo(() => {
    const own = evaluation?.raterScores.find((raterScore) => raterScore.raterId === openRater.id);
    return Object.fromEntries((own?.criterionScores ?? []).flatMap((c) => c.subFactorScores.map((sf) => [sf.subFactorId, sf.score])));
  }, [evaluation, openRater.id]);

  // Each rater's own results: the open card shows these, never the team's, so nobody scores toward a colleague.
  const cards = useMemo(
    () =>
      raters.map((rater) => ({
        rater,
        name: raterLabel(rater, raters),
        calculations: evaluation ? calculateAllPrism({ raters: [rater], raterScores: evaluation.raterScores }, psModel) : EMPTY_CALCULATIONS,
      })),
    [evaluation, psModel, raters],
  );
  const openCard = cards.find((card) => card.rater.id === openRater.id)!;
  const { calculations } = openCard;

  // The team's total on the open card: null until two cards are complete, hidden until this one is.
  const othersScored = evaluation !== null && isScored({ raterScores: evaluation.raterScores.filter((rs) => rs.raterId !== openRater.id && raters.some((rater) => rater.id === rs.raterId)) });
  const teamTotal =
    othersScored && !isPrismComplete(calculations)
      ? ('hidden' as const)
      : cards.filter((card) => isPrismComplete(card.calculations)).length > 1
        ? (evaluation?.calculations.totalScore ?? null)
        : null;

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

  // The first score, name, AI rater or group session makes the project's first evaluation: a visit writes
  // nothing (D-01). It reads the store, not this render: Radix Tabs calls onValueChange on mousedown
  // and again on focus, before React re-renders, and a second evaluation would follow.
  const ensureEvaluation = useCallback((): PrismEvaluationModel | null => {
    const live = () => useStore.getState().prismProjects.find((candidate) => candidate.id === projectId);
    const before = live();
    if (!before) return null;
    const existing = currentEvaluation(before);
    if (existing) return existing;
    const now = new Date().toISOString();
    const first: PrismRater = { id: crypto.randomUUID(), name: reviewerName, type: 'human' };
    startedHere.current = first.id;
    createEvaluation(projectId, {
      id: crypto.randomUUID(),
      projectId,
      name: 'Initial Evaluation',
      mode: 'individual',
      raters: [first],
      raterScores: [],
      calculations: EMPTY_CALCULATIONS,
      criteriaVersion: PRISM_CRITERIA_VERSION,
      createdAt: now,
      updatedAt: now,
    });
    const after = live();
    return (after && currentEvaluation(after)) ?? null;
  }, [createEvaluation, projectId, reviewerName]);

  // The open card in the store, made when nobody has one yet. Null when the rater on screen is no longer
  // there: their score must not land on someone else's card.
  const openId = openRater.id;
  const ensureOpenRater = useCallback((): { evalId: string; rater: PrismRater } | null => {
    const live = ensureEvaluation();
    if (!live) return null;
    const people = teamRaters(live.raters);
    const rater = openId === NOT_STARTED ? people[0] : people.find((candidate) => candidate.id === openId);
    if (rater) return { evalId: live.id, rater };
    if (openId !== NOT_STARTED) return null;
    const started: PrismRater = { id: crypto.randomUUID(), name: reviewerName, type: 'human' };
    startedHere.current = started.id;
    addPrismRaterWithScores(projectId, live.id, started, { raterId: started.id, criterionScores: [] });
    return { evalId: live.id, rater: started };
  }, [addPrismRaterWithScores, ensureEvaluation, openId, projectId, reviewerName]);

  // The last score change, whose card it was on, and the score it replaced (null: none), so a tap can be
  // taken back (UX review, 2026-12-15).
  const [lastChange, setLastChange] = useState<{ raterId: string; criterionId: string; subFactorId: string; previous: number | null } | null>(null);

  // The store write is synchronous (it recalculates the evaluation); the DAL queue debounces the save.
  const handleScoreChange = useCallback(
    (criterionId: string, subFactorId: string, score: number) => {
      const target = ensureOpenRater();
      if (!target) return;
      setLastChange({ raterId: target.rater.id, criterionId, subFactorId, previous: scores[subFactorId] ?? null });
      updatePrismRaterScoresBatch(projectId, target.evalId, target.rater.id, [{ criterionId, subFactorId, score }]);
    },
    [ensureOpenRater, projectId, scores, updatePrismRaterScoresBatch],
  );

  // Puts back the score the last change replaced, through the same write, so it saves like any score.
  const canUndo = lastChange !== null && lastChange.raterId === openRater.id;
  const undo = useCallback(() => {
    if (!lastChange || !activeEvalId) return;
    const { raterId, criterionId, subFactorId, previous } = lastChange;
    updatePrismRaterScoresBatch(projectId, activeEvalId, raterId, [{ criterionId, subFactorId, score: previous }]);
    setLastChange(null);
  }, [activeEvalId, lastChange, projectId, updatePrismRaterScoresBatch]);

  /** Name the open card's rater. Returns why not, or null once it is done. */
  const renameOpenRater = (name: string): string | null => {
    const error = raterNameError(name, raters, openRater.id);
    if (error) return error;
    const target = ensureOpenRater();
    if (!target) return null;
    renamePrismRater(projectId, target.evalId, target.rater.id, name);
    // Whoever starts a card on this browser signs its reviews too: the next project starts with the name.
    if (startedHere.current === target.rater.id && isUnnamed(target.rater) && reviewerName === '') {
      window.localStorage.setItem(REVIEWER_NAME_KEY, name.trim());
    }
    return null;
  };

  /** Add a person and open their card. The first name given goes to an empty card without one. */
  const addRater = (name: string): string | null => {
    const error = raterNameError(name, raters);
    if (error) return error;
    if (isUnnamed(openRater) && Object.keys(scores).length === 0) return renameOpenRater(name);
    const target = ensureOpenRater();
    if (!target) return null;
    const rater: PrismRater = { id: crypto.randomUUID(), name: name.trim(), type: 'human' };
    addPrismRaterWithScores(projectId, target.evalId, rater, { raterId: rater.id, criterionScores: [] });
    setChosenId(rater.id);
    return null;
  };

  /** Remove the open card's rater and their scores; the toast puts both back. */
  const removeOpenRater = () => {
    if (!evaluation) return;
    const { id: evalId } = evaluation;
    const index = evaluation.raters.findIndex((rater) => rater.id === openRater.id);
    const rater = evaluation.raters[index];
    if (!rater) return;
    const own = evaluation.raterScores.find((rs) => rs.raterId === rater.id) ?? { raterId: rater.id, criterionScores: [] };
    removePrismRater(projectId, evalId, rater.id);
    setChosenId(null);
    toast.success(`Removed ${openCard.name}.`, {
      action: { label: 'Undo', onClick: () => addPrismRaterWithScores(projectId, evalId, rater, own, index) },
    });
  };

  return {
    activeEvalId,
    cards,
    openCard,
    teamTotal,
    openRaterCard: setChosenId,
    addRater,
    renameOpenRater,
    removeOpenRater,
    /** Whether the open card is stored: a card nobody has started can't be removed. */
    hasStoredRater: openRater.id !== NOT_STARTED,
    ensureEvaluation,
    // Scores given against the sub-factor wording before Cooper's carry no version (P-14); an
    // evaluation with no scores yet takes the version with its first one.
    earlierWordingUpdatedAt:
      evaluation && evaluation.criteriaVersion === undefined && isScored(evaluation) ? evaluation.updatedAt : undefined,
    handleScoreChange,
    canUndo,
    undo,
    portfolioScores,
    project,
    scores,
  };
}
