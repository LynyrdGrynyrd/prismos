'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/composition/store';
import { calculateAllPrism, isUnnamed, mayScoreCard, ownRater, raterLabel, raterNameError, teamRaters, type ScoringMember } from '@/modules/prism/model';
import { PRISM_CRITERIA_VERSION, currentEvaluation, isPrismComplete, isScored } from '@/modules/projects/model';
import type { PrismCalculations, PrismEvaluationModel, PrismRater } from '@/modules/projects/model';
import { flushQueuedPrismProjectWrites } from '@/modules/projects/state';
import { allows } from '@/platform/auth/permissions';
import { REVIEWER_NAME_KEY } from '@/platform/storage/client-storage';
import { newId } from '@/shared/lib/new-id';

const EMPTY_CALCULATIONS: PrismCalculations = {
  mainScores: {},
  scoredCriteria: 0,
  totalScore: null,
  ps: null,
  psModel: 'lookup',
};

/** The id of this person's card before they have one in the store: a visit writes nothing. */
const NOT_STARTED = 'not-started';

export function usePrismScoringSession(projectId: string) {
  const { prismProjects, viewer, viewerRole, psModel, createEvaluation, updatePrismRaterScoresBatch, addPrismRaterWithScores, renamePrismRater, removePrismRater } =
    useStore(
      useShallow((state) => ({
        prismProjects: state.prismProjects,
        viewer: state.viewer,
        viewerRole: state.viewerRole,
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

  const canScore = allows(viewerRole, 'run:prism');
  const mayEdit = allows(viewerRole, 'edit:projects');
  // Null on a browser the team shares, where whoever is at it scores any card.
  const member = useMemo<ScoringMember | null>(() => (viewer ? { ...viewer, mayEdit } : null), [mayEdit, viewer]);

  const [reviewerName] = useState(() => (typeof window === 'undefined' ? '' : (window.localStorage.getItem(REVIEWER_NAME_KEY) ?? '').trim()));
  /** This person's card: under their account in DB mode, else under the reviewer name this browser holds. */
  const newOwnRater = useCallback(
    (id: string): PrismRater => ({ id, type: 'human', ...(member ? { name: member.name, userId: member.id } : { name: reviewerName }) }),
    [member, reviewerName],
  );

  const own = evaluation ? ownRater(evaluation.raters, member) : undefined;
  const raters = useMemo<PrismRater[]>(() => {
    const people = teamRaters(evaluation?.raters ?? []);
    if (!canScore) return people.length > 0 ? people : [{ id: NOT_STARTED, name: '', type: 'human' }];
    return own ? people : [...people, newOwnRater(NOT_STARTED)];
  }, [canScore, evaluation, newOwnRater, own]);

  // Whose card is open. Every score goes to the rater the screen names, by id.
  const [chosenId, setChosenId] = useState<string | null>(null);
  const openRater =
    raters.find((rater) => rater.id === chosenId) ?? (canScore ? raters.find((rater) => rater.id === (own?.id ?? NOT_STARTED)) : undefined) ?? raters[0]!;
  // The chosen card went, taken away by a colleague: the next tap must not land on the one shown instead.
  const isGone = chosenId !== null && chosenId !== NOT_STARTED && chosenId !== openRater.id;
  const isOwnToScore = canScore && mayScoreCard(openRater, member);
  const mayScore = isOwnToScore && !isGone;
  const startedHere = useRef<string | null>(null);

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
  const card = cards.find(({ rater }) => rater.id === openRater.id)!;
  const isDone = (candidate: (typeof cards)[number]) => isPrismComplete(candidate.calculations);
  // Nobody scores toward a colleague: a member sees another's card once their own is complete, and an
  // unfinished card shows no team score. A director who only runs the session has no card to finish.
  const ownDone = cards.some((candidate) => candidate.rater.id === own?.id && isDone(candidate));
  const cardHidden = canScore && !isOwnToScore && !ownDone && !(mayEdit && !own);
  const openCard = cardHidden ? { ...card, calculations: { ...EMPTY_CALCULATIONS, scoredCriteria: card.calculations.scoredCriteria } } : card;
  const teamHidden =
    !cardHidden &&
    !isDone(card) &&
    evaluation !== null &&
    isScored({ raterScores: evaluation.raterScores.filter((rs) => rs.raterId !== openRater.id && raters.some((rater) => rater.id === rs.raterId)) });
  const teamTotal = isDone(openCard) && cards.filter(isDone).length > 1 ? (evaluation?.calculations.totalScore ?? null) : null;

  const scores: Record<string, number | null> = useMemo(() => {
    const given = cardHidden ? undefined : evaluation?.raterScores.find((raterScore) => raterScore.raterId === openRater.id);
    return Object.fromEntries((given?.criterionScores ?? []).flatMap((c) => c.subFactorScores.map((sf) => [sf.subFactorId, sf.score])));
  }, [cardHidden, evaluation, openRater.id]);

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
  // nothing. It reads the store, not this render: Radix Tabs calls onValueChange on mousedown
  // and again on focus, before React re-renders, and a second evaluation would follow.
  // `first` is the rater it starts with, this person unless someone is added by name.
  const ensureEvaluation = useCallback((first?: PrismRater): PrismEvaluationModel | null => {
    const live = () => useStore.getState().prismProjects.find((candidate) => candidate.id === projectId);
    const before = live();
    if (!before) return null;
    const existing = currentEvaluation(before);
    if (existing) return existing;
    const now = new Date().toISOString();
    const rater = first ?? newOwnRater(newId());
    startedHere.current = rater.id;
    createEvaluation(projectId, {
      id: newId(),
      projectId,
      name: 'Initial Evaluation',
      mode: 'individual',
      raters: [rater],
      raterScores: [],
      calculations: EMPTY_CALCULATIONS,
      criteriaVersion: PRISM_CRITERIA_VERSION,
      createdAt: now,
      updatedAt: now,
    });
    const after = live();
    return (after && currentEvaluation(after)) ?? null;
  }, [createEvaluation, newOwnRater, projectId]);

  // The open card in the store; this person's own is made the first time it is needed. Null when it is not
  // theirs to score, or the rater on screen is no longer there: a score must not land on someone else's card.
  const openId = openRater.id;
  const ensureOpenRater = useCallback((): { evalId: string; rater: PrismRater } | null => {
    if (!mayScore) return null;
    const live = ensureEvaluation();
    if (!live) return null;
    const rater = openId === NOT_STARTED ? ownRater(live.raters, member) : live.raters.find((candidate) => candidate.id === openId);
    if (rater) return { evalId: live.id, rater };
    if (openId !== NOT_STARTED) return null;
    const started = newOwnRater(newId());
    startedHere.current = started.id;
    addPrismRaterWithScores(projectId, live.id, started, { raterId: started.id, criterionScores: [] });
    return { evalId: live.id, rater: started };
  }, [addPrismRaterWithScores, ensureEvaluation, mayScore, member, newOwnRater, openId, projectId]);

  // The last score change, whose card it was on, and the score it replaced (null: none), so a tap can be
  // taken back (UX review, 2026-12-15).
  const [lastChange, setLastChange] = useState<{ raterId: string; criterionId: string; subFactorId: string; score: number; previous: number | null } | null>(null);

  // The store write is synchronous (it recalculates the evaluation); the DAL queue debounces the save.
  const handleScoreChange = useCallback(
    (criterionId: string, subFactorId: string, score: number) => {
      const target = ensureOpenRater();
      if (!target) return;
      setLastChange({ raterId: target.rater.id, criterionId, subFactorId, score, previous: scores[subFactorId] ?? null });
      updatePrismRaterScoresBatch(projectId, target.evalId, target.rater.id, [{ criterionId, subFactorId, score }]);
    },
    [ensureOpenRater, projectId, scores, updatePrismRaterScoresBatch],
  );

  // Puts back the score the last change replaced, through the same write, so it saves like any score.
  // A score someone else gave there since is not this change's to take back.
  const canUndo = lastChange !== null && lastChange.raterId === openRater.id && scores[lastChange.subFactorId] === lastChange.score;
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
    // Whoever starts a card on a shared browser signs its reviews too: the next project starts with the name.
    if (!member && startedHere.current === target.rater.id && isUnnamed(target.rater) && reviewerName === '') {
      window.localStorage.setItem(REVIEWER_NAME_KEY, name.trim());
    }
    return null;
  };

  /** Add a person and open their card. The first name given goes to an empty card without one. */
  const addRater = (name: string): string | null => {
    const error = raterNameError(name, raters);
    if (error) return error;
    if (isUnnamed(openRater) && Object.keys(scores).length === 0) return renameOpenRater(name);
    // On a shared browser the person already on screen keeps their place on the list.
    if (!member) ensureOpenRater();
    const rater: PrismRater = { id: newId(), name: name.trim(), type: 'human' };
    const live = ensureEvaluation(rater);
    if (!live) return null;
    if (!live.raters.some(({ id }) => id === rater.id)) addPrismRaterWithScores(projectId, live.id, rater, { raterId: rater.id, criterionScores: [] });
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
    const given = evaluation.raterScores.find((rs) => rs.raterId === rater.id) ?? { raterId: rater.id, criterionScores: [] };
    removePrismRater(projectId, evalId, rater.id);
    setChosenId(null);
    void flushQueuedPrismProjectWrites().then((saved) => {
      if (!saved) return;
      toast.success(`Removed ${openCard.name}.`, {
        action: { label: 'Undo', onClick: () => addPrismRaterWithScores(projectId, evalId, rater, given, index) },
      });
    });
  };

  return {
    activeEvalId,
    cards,
    openCard,
    teamTotal,
    /** Why the card shows less than there is: whose finish it waits for. */
    hidden: cardHidden ? ('card' as const) : teamHidden ? ('team' as const) : null,
    /** Whether scores may go on the open card. */
    mayScore,
    /** Who may add people, and remove the open card once there is one: the role that edits the project. */
    mayManage: mayEdit,
    /** In DB mode a member's card carries their account's name. */
    mayRename: mayScore && (!member || openRater.userId === undefined),
    openRaterCard: setChosenId,
    addRater,
    renameOpenRater,
    removeOpenRater,
    /** Whether the open card is stored: a card nobody has started can't be removed. */
    hasStoredRater: openRater.id !== NOT_STARTED,
    ensureEvaluation,
    // Scores given against the sub-factor wording before Cooper's carry no version; an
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
