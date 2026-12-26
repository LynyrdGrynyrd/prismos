import { isDeepStrictEqual } from 'node:util';
import { calculateAllPrism, type PsModelConfig } from '@/modules/prism/model';
import {
  deriveFinancials,
  isScored,
  PRISM_CRITERIA_VERSION,
  settleProject,
  type PrismEvaluationModel,
  type PrismProject,
  type PrismRater,
} from '@/modules/projects/model';
import type { ScorecardRater, ScorecardRecord } from '@/modules/strategy/model';
import { RefusedWrite } from './refused-write';

/** The signed-in person a save of scores comes from. */
export interface Scorer {
  userId: string;
  name: string;
  /** Whether they may change the project itself (`edit:projects`), not only score it. */
  mayEdit: boolean;
}

interface MergeContext {
  scorer: Scorer;
  /** The save was made from the project as it is stored now. */
  fresh: boolean;
  psModel: PsModelConfig;
}

/** How far ahead of the server a browser's clock may run before its time is not taken. */
const CLOCK_SKEW_MS = 60_000;

/**
 * The stored project with the scorer's own rater entries as they sent them, and nothing else of
 * theirs; the results are worked out again here. Two people who score at once both keep their
 * scores: a save made from an older copy still changes only its sender's entries.
 *
 * An evaluator owns the entries that carry their account id: one human rater, and the AI runs they
 * added. A save from the stored copy that changes anything else is refused with a 403. From an
 * older copy the server cannot tell a change from a difference in age, so what an evaluator may
 * not change is left as stored; a director's save goes through only when nothing but scores differ,
 * else it gets the 409 a stale edit gets.
 */
export function mergeOwnScores(stored: PrismProject, sent: PrismProject, { scorer, fresh, psModel }: MergeContext): PrismProject {
  const refuse: () => never = () => {
    if (fresh) throw new RefusedWrite(403, 'Your role saves your own PRISM scores only');
    throw new RefusedWrite(409, 'The project changed since it was loaded', stored);
  };
  const strict = fresh || scorer.mayEdit;
  const evaluations = [...stored.prismEvaluations];

  if (strict) {
    const ids = (project: PrismProject) => project.prismEvaluations.map((evaluation) => evaluation.id);
    if (!sameApartFromScores(stored, sent)) refuse();
    // First scores come in an evaluation of their own; from an older copy, someone else's may have come before them.
    const [first, ...more] = sent.prismEvaluations;
    const areFirst = first !== undefined && more.length === 0 && !ids(stored).includes(first.id) && (!fresh || evaluations.length === 0);
    if (!areFirst && !isDeepStrictEqual(ids(stored), ids(sent))) refuse();
  }

  for (const theirs of sent.prismEvaluations) {
    let index = evaluations.findIndex((evaluation) => evaluation.id === theirs.id);
    if (index === -1 && evaluations.length === 0) {
      // The project's first scores make its evaluation, which holds nothing but them.
      if (theirs.prompts || theirs.stage1) refuse();
      const empty = { raters: [], raterScores: [] };
      index = evaluations.push({ ...theirs, ...empty, projectId: stored.id, criteriaVersion: PRISM_CRITERIA_VERSION, calculations: calculateAllPrism(empty, psModel) }) - 1;
    }
    // Two people gave the first scores at once: the later ones join the evaluation the first one made.
    const joins = index === -1;
    if (joins) index = evaluations.length - 1;
    // Only a person's own scores join, so a director's save that holds more is refused rather than cut down.
    if (joins && strict && (theirs.prompts || theirs.stage1 || theirs.raters.some((rater) => rater.userId !== scorer.userId))) refuse();
    evaluations[index] = mergeEvaluation(evaluations[index]!, theirs, { scorer, fresh, psModel }, strict && !joins, refuse);
  }

  const changed = evaluations.length !== stored.prismEvaluations.length || evaluations.some((evaluation, i) => evaluation !== stored.prismEvaluations[i]);
  if (!changed) return fresh ? stored : refuse();
  return { ...stored, prismEvaluations: evaluations, updatedAt: nextVersion(stored.updatedAt, sent.updatedAt, fresh) };
}

function mergeEvaluation(
  target: PrismEvaluationModel,
  sent: PrismEvaluationModel,
  { scorer, fresh, psModel }: MergeContext,
  strict: boolean,
  refuse: () => never,
): PrismEvaluationModel {
  const storedRater = new Map(target.raters.map((rater) => [rater.id, rater]));
  const isOwn = (rater: PrismRater) => {
    const known = storedRater.get(rater.id);
    // A new entry is the sender's; from an older copy only when it says so, since it may be one removed meanwhile.
    return known ? known.userId === scorer.userId : rater.userId === scorer.userId || (fresh && rater.userId === undefined);
  };

  if (strict) {
    // Another member's entry in an older copy is only out of date; a fresh copy's must be as stored.
    const compared = (rater: PrismRater) => !isOwn(rater) && (fresh || storedRater.get(rater.id)?.userId === undefined);
    const sentIds = new Set(sent.raters.map((rater) => rater.id));
    // An older copy also lacks the entries other members have made since. One its sender took out in
    // the same save cannot be told from those, so it stays: keeping scores is the safer mistake.
    // The sender's own agent may have added a run since, as a colleague may have.
    const mayLack = (rater: PrismRater) => !fresh && rater.userId !== undefined && (rater.userId !== scorer.userId || rater.aiRun?.source === 'agent');
    if (target.raters.some((rater) => !sentIds.has(rater.id) && !mayLack(rater))) refuse();
    if (!isDeepStrictEqual(withRaters(target, compared), withRaters(sent, compared))) refuse();
  }

  const merged: PrismEvaluationModel = { ...target, raters: [...target.raters], raterScores: [...target.raterScores] };
  const ownHuman = target.raters.find((rater) => rater.type === 'human' && rater.userId === scorer.userId);
  let humans = 0;
  for (const rater of sent.raters.filter(isOwn)) {
    const known = storedRater.get(rater.id);
    // An agent's run comes in through the API alone: one in an older copy that is not stored was taken out since.
    if (!known && !fresh && rater.aiRun?.source === 'agent') continue;
    // One person is one rater: a run cannot turn into a vote, nor a second entry add one.
    if ((known && known.type !== rater.type) || (rater.type === 'human' && ++humans > 1)) refuse();
    // The same person's other tab made its own entry before it saw this one: it is the same rater.
    const id = rater.type === 'human' ? (ownHuman?.id ?? rater.id) : rater.id;
    const entry: PrismRater =
      rater.type === 'human'
        ? { id, name: scorer.name, type: 'human', userId: scorer.userId, ...(rater.scoredAt === undefined ? {} : { scoredAt: rater.scoredAt }) }
        : { ...rater, userId: scorer.userId };
    const scores = sent.raterScores.findLast((record) => record.raterId === rater.id);
    merged.raters = replaceOrAdd(merged.raters, entry, (other) => other.id === id);
    merged.raterScores = scores
      ? replaceOrAdd(merged.raterScores, { ...scores, raterId: id }, (other) => other.raterId === id)
      : merged.raterScores.filter((other) => other.raterId !== id);
  }

  if (isDeepStrictEqual(merged, target)) return target;
  // The first scores are given against today's sub-factor wording, as in the store's own save.
  if (!isScored(target) && isScored(merged)) merged.criteriaVersion = PRISM_CRITERIA_VERSION;
  merged.calculations = calculateAllPrism(merged, psModel);
  merged.updatedAt = new Date().toISOString();
  return merged;
}

function replaceOrAdd<T>(list: readonly T[], item: T, matches: (other: T) => boolean): T[] {
  const index = list.findIndex(matches);
  return index === -1 ? [...list, item] : list.with(index, item);
}

/** An evaluation with only the raters `keep` takes, and without what the server works out itself. */
function withRaters(evaluation: PrismEvaluationModel, keep: (rater: PrismRater) => boolean) {
  const { calculations: _calculations, updatedAt: _updatedAt, criteriaVersion: _version, ...rest } = evaluation;
  const kept = new Set(evaluation.raters.filter(keep).map((rater) => rater.id));
  const dropped = new Set(evaluation.raters.filter((rater) => !keep(rater)).map((rater) => rater.id));
  return {
    ...rest,
    raters: evaluation.raters.filter((rater) => kept.has(rater.id)),
    // Scores that name no rater stay in, so an evaluator cannot add any.
    raterScores: evaluation.raterScores.filter((record) => !dropped.has(record.raterId)),
  };
}

/**
 * Whether two copies of a project agree on all but its evaluations. Each is settled first, as the sender's page
 * did with its own: a figure stored by an older version is worked out again, and its Monte Carlo summary dated.
 */
function sameApartFromScores(a: PrismProject, b: PrismProject): boolean {
  const plain = (project: PrismProject): unknown => {
    const derived = { ...project, financials: deriveFinancials(project), prismEvaluations: [] };
    return JSON.parse(JSON.stringify(settleProject(derived, derived, '')));
  };
  return isDeepStrictEqual(plain(a), plain(b));
}

/**
 * The version the merged project is stored under, always later than the last. A fresh save keeps
 * the time its sender's copy carries, so the sender's next save is fresh too; after a merge the
 * sender's copy is out of date, and must not carry the stored version.
 */
function nextVersion(stored: string, sent: string, fresh: boolean): string {
  const now = Date.now();
  const storedAt = Date.parse(stored);
  const sentAt = Date.parse(sent);
  if (fresh && sentAt > storedAt && sentAt <= now + CLOCK_SKEW_MS) return new Date(sentAt).toISOString();
  const next = Math.max(now, storedAt + 1);
  return new Date(next === sentAt ? next + 1 : next).toISOString();
}

const ONE_ROW = 'Your role saves your own scorecard row only';

const ownRow = (row: ScorecardRater, id: string, scorer: Scorer): ScorecardRater => ({
  ...row,
  id,
  name: scorer.name,
  userId: scorer.userId,
  scoredAt: new Date().toISOString(),
});

/** A new scorecard as an evaluator may make it: with their own row, or none. */
export function ownScorecard(sent: ScorecardRecord, scorer: Scorer): ScorecardRecord {
  const [row, ...others] = sent.raters;
  if (others.length > 0 || (row?.userId !== undefined && row.userId !== scorer.userId)) throw new RefusedWrite(403, ONE_ROW);
  return row ? { ...sent, raters: [ownRow(row, row.id, scorer)] } : sent;
}

/**
 * A stored scorecard with the evaluator's own row as they sent it, or without it when they took it
 * off. Everyone else's rows stay as stored: one the sender holds an older copy of (it was scored
 * again since) is passed over, one they changed is refused.
 */
export function mergeOwnRater(stored: ScorecardRecord, sent: ScorecardRecord, scorer: Scorer): ScorecardRecord {
  const refuse: () => never = () => {
    throw new RefusedWrite(403, ONE_ROW);
  };
  if (sent.projectId !== stored.projectId || sent.kind !== stored.kind || sent.gateNumber !== stored.gateNumber) refuse();
  const mine = stored.raters.find((row) => row.userId === scorer.userId);

  const added: ScorecardRater[] = [];
  for (const row of sent.raters) {
    if (row.id === mine?.id) continue;
    const known = stored.raters.find((other) => other.id === row.id);
    if (!known) added.push(row);
    else if (!isDeepStrictEqual(row, known) && !(Date.parse(row.scoredAt) < Date.parse(known.scoredAt))) refuse();
  }
  // A row someone removed since the sender's copy was read is not theirs either.
  const claimed = added.filter((row) => row.userId === scorer.userId);
  const own = claimed.length > 0 ? claimed : added.filter((row) => row.userId === undefined);
  const kept = sent.raters.find((row) => row.id === mine?.id);
  if (own.length + (kept ? 1 : 0) > 1) refuse();

  const row = kept ?? own[0];
  const raters = !row
    ? stored.raters.filter((other) => other !== mine)
    : mine && isDeepStrictEqual({ ...row, id: mine.id }, mine)
      ? stored.raters
      : replaceOrAdd(stored.raters, ownRow(row, mine?.id ?? row.id, scorer), (other) => other === mine);
  return { ...stored, raters, updatedAt: new Date().toISOString() };
}
