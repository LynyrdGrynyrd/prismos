import { EVEN_PROBABILITIES, STAGES, isProductProject, stageOpenedBy, wentElsewhere, type NewProjectProbabilities, type PrismProject, type StageGateStage } from '@/modules/projects/model';
import { localDay } from '@/shared/lib/format-utils';
import { byRecorded, isGoDecision, type GateReviewRecord, type GateSnapshot } from './gate-review';
import { standingReview, type PostLaunchReview } from './post-launch-review';

/** The stages a chance is entered for, each from the stage a project has reached once it is in it. The market is Launch and after. */
const STAGE_CHANCES = [
  { stage: 'Business Case', symbol: 'Pf', from: 'business-case', chance: 'probabilityFeasibilitySuccess' },
  { stage: 'Development', symbol: 'Pd', from: 'development', chance: 'probabilityDevelopmentSuccess' },
  { stage: 'Testing', symbol: 'Pv', from: 'testing', chance: 'probabilityValidationSuccess' },
  { stage: 'Market', symbol: 'Pc', from: 'launch', chance: 'probabilityCommercialSuccess' },
] as const satisfies readonly { stage: string; symbol: string; from: StageGateStage; chance: keyof NewProjectProbabilities }[];

type Outcome = 'gotThrough' | 'stopped' | 'stoppedForOtherReasons' | 'stillIn';

/** What became of the projects that went into a stage: the four outcomes add up to them. */
export interface StageRecord extends Record<Outcome, number> {
  stage: (typeof STAGE_CHANCES)[number]['stage'];
  /** The chance entered for the stage: Pf, Pd, Pv or Pc. */
  symbol: (typeof STAGE_CHANCES)[number]['symbol'];
  /** The projects an estimate is compared for: their chances, and how many of them got through or are still in it. */
  compared: { chances: number[]; gotThrough: number; stillIn: number };
  /** The ids of the projects left out of `compared` for want of an estimate. */
  withoutEstimate: string[];
}

const at = (stage: StageGateStage) => STAGES.indexOf(stage);
const DEVELOPMENT = at('development');
const LAUNCH = at('launch');

/** The stage a Go opened; null for one that completed the project, which keeps its stage. Reviews recorded before `after` was kept take it from the process. */
function stageOpened({ after, gateNumber }: GateReviewRecord, { processVariant }: PrismProject): StageGateStage | null {
  if (!after) return stageOpenedBy(processVariant, gateNumber);
  return after.status === 'completed' ? null : after.stage;
}

/** What a project promoted from an idea started with before 0.10.0. */
const OLD_IDEA_PROBABILITIES: NewProjectProbabilities = {
  probabilityFeasibilitySuccess: 0.7,
  probabilityDevelopmentSuccess: 0.7,
  probabilityValidationSuccess: 0.8,
  probabilityCommercialSuccess: 0.6,
};

/**
 * The chance a decision froze, or null when it froze none or nobody may have entered it. One date stands for
 * all four, so a chance still at the 50% a project starts with may be nobody's: calling it an estimate would
 * blame a team for one it never made.
 */
function enteredChance(snapshot: GateSnapshot | undefined, chance: keyof NewProjectProbabilities): number | null {
  if (!snapshot) return null;
  const { inputs, probabilitiesSetAt } = snapshot;
  const fromIdea = probabilitiesSetAt === undefined && Object.entries(OLD_IDEA_PROBABILITIES).every(([key, start]) => inputs[key as keyof NewProjectProbabilities] === start);
  return fromIdea || inputs[chance] === EVEN_PROBABILITIES[chance] ? null : inputs[chance];
}

/** The first of the days these fall on; null with none. */
function firstDay(...stamps: (string | undefined)[]): string | null {
  return stamps.flatMap((stamp) => (stamp === undefined ? [] : localDay(stamp))).toSorted()[0] ?? null;
}

/**
 * What became of a project in a stage it went into, and the first day the records show it: the day a
 * decision names or the day it was recorded, whichever came first. `later` are the decisions since the Go
 * that let it in, so the first Go among them took it out.
 */
function outcomeIn(stage: number, project: PrismProject, later: readonly GateReviewRecord[], final: PostLaunchReview | null): { outcome: Outcome; day: string | null } {
  const isPast = at(project.stage) > stage;
  if (stage === LAUNCH) {
    if (final) return { outcome: final.metFinancialObjectives ? 'gotThrough' : 'stopped', day: firstDay(final.reviewedAt, final.createdAt) };
  } else if (isPast || project.status === 'completed') {
    const exit = later.find((review) => isGoDecision(review.decision));
    // No gate closes Development in Lite and XPress: the project's last move is the one day on record.
    const day = exit ? firstDay(exit.reviewDate, exit.createdAt) : firstDay(isPast ? project.stageChangedAt : project.completedAt);
    return { outcome: 'gotThrough', day };
  }
  if (project.status === 'killed') {
    const kill = later.findLast((review) => review.decision === 'kill');
    // The kill rates count one for Priorities: they ask how often the team kills, and this asks whether the stage's work succeeds.
    const forOtherReasons = project.killReason === 'priorities' || wentElsewhere(project);
    return { outcome: forOtherReasons ? 'stoppedForOtherReasons' : 'stopped', day: firstDay(project.killedAt, kill?.reviewDate, kill?.createdAt) };
  }
  return { outcome: 'stillIn', day: null };
}

/**
 * What became of the product projects that went into each stage, beside the chances their teams had entered.
 *
 * - A project went into a stage when it has reached it and a recorded Go opened that stage or an earlier
 *   one. One loaded into the middle of the process does not count: teams load the projects that survived.
 *   Each counts once, by where it stands now, so a Recycle takes it out of the stages ahead.
 *   Technology development ends with Development.
 * - It got through once it is past the stage or completed, and stopped when it was killed there. The market's
 *   answer is the latest Final post-launch review: whether the project met its financial objectives.
 * - Its estimate is the chance frozen at the latest Go that opened the stage or an earlier one. It is compared
 *   when someone had entered it, on a day before the answer: the estimate of a finished project typed in
 *   afterwards repeats what was known. A chance of 50% is left out, since every project starts with it.
 *
 * The counting rules are Pippin conventions.
 *
 * @see Boer, F.P. (2003). "Risk-Adjusted Valuation of R&D Projects." Research-Technology Management, 46(5), 50-58. (A stage's
 *   chance of success is the chance of getting through its gate.)
 */
export function stageRecords(
  projects: readonly PrismProject[],
  gateReviews: readonly GateReviewRecord[],
  postLaunchReviews: readonly PostLaunchReview[],
): StageRecord[] {
  const products = projects.filter(isProductProject).map((project) => {
    const standing = standingReview(postLaunchReviews, project.id);
    return {
      project,
      reviews: gateReviews.filter((review) => review.projectId === project.id).toSorted(byRecorded),
      final: standing?.reviewType === 'final' ? standing : null,
      last: project.trackType === 'technology-development' || project.processVariant === 'td' ? DEVELOPMENT : LAUNCH,
    };
  });

  return STAGE_CHANCES.map(({ stage, symbol, from, chance }) => {
    const record: StageRecord = {
      stage,
      symbol,
      gotThrough: 0,
      stopped: 0,
      stoppedForOtherReasons: 0,
      stillIn: 0,
      compared: { chances: [], gotThrough: 0, stillIn: 0 },
      withoutEstimate: [],
    };
    for (const { project, reviews, final, last } of products) {
      if (at(project.stage) < at(from) || last < at(from)) continue;
      const entry = reviews.findLastIndex((review) => {
        const opened = isGoDecision(review.decision) ? stageOpened(review, project) : null;
        return opened !== null && at(opened) <= at(from);
      });
      const go = reviews[entry];
      if (!go) continue;

      const { outcome, day } = outcomeIn(at(from), project, reviews.slice(entry + 1), final);
      record[outcome] += 1;
      if (outcome === 'stoppedForOtherReasons') continue;

      const estimate = enteredChance(go.snapshot, chance);
      const isBeforeAnswer = outcome === 'stillIn' || (day !== null && localDay(go.createdAt) < day);
      if (estimate === null || !isBeforeAnswer) {
        record.withoutEstimate.push(project.id);
        continue;
      }
      record.compared.chances.push(estimate);
      if (outcome !== 'stopped') record.compared[outcome] += 1;
    }
    return record;
  });
}

/** How many projects have left the stage, for whatever reason. */
export const finishedCount = ({ gotThrough, stopped, stoppedForOtherReasons }: StageRecord): number => gotThrough + stopped + stoppedForOtherReasons;

/** What may be cut from each end of the allowed range. */
const TAIL = 0.025;

/**
 * How many projects would get through, in the middle 95% of cases, if each had exactly the chance its team
 * entered and none said anything about another. Exact: the chance of each count, built project by project,
 * with at most 2.5% cut from each end. A Pippin convention, not Cooper's.
 */
export function allowedRange(chances: readonly number[]): [low: number, high: number] {
  let counts = [1];
  for (const p of chances) {
    counts = [...counts, 0].map((same, k) => same * (1 - p) + (counts[k - 1] ?? 0) * p);
  }
  let low = 0;
  for (let cut = counts[low]!; cut <= TAIL; cut += counts[low]!) low += 1;
  let high = chances.length;
  for (let cut = counts[high]!; cut <= TAIL; cut += counts[high]!) high -= 1;
  return [low, high];
}

/** A stage's record against its estimates, over the projects that have one. */
export interface StageComparison {
  of: number;
  /** Of them, how many have an answer. */
  answered: number;
  /** From those that got through to those plus the ones still in it. */
  couldEnd: [low: number, high: number];
  allowed: [low: number, high: number];
  /** Fewer or more got through than the estimates allow, however those still in it end; null while the ranges touch. */
  outside: 'fewer' | 'more' | null;
}

/**
 * Compares both ways the projects still in the stage can end: a kill takes months and a success years, so
 * the finished ones alone would make a sound estimate look too high.
 */
export function compareStage({ compared: { chances, gotThrough, stillIn } }: StageRecord): StageComparison {
  const couldEnd: [number, number] = [gotThrough, gotThrough + stillIn];
  const allowed = allowedRange(chances);
  return {
    of: chances.length,
    answered: chances.length - stillIn,
    couldEnd,
    allowed,
    outside: couldEnd[1] < allowed[0] ? 'fewer' : couldEnd[0] > allowed[1] ? 'more' : null,
  };
}

/** "14 went in: 4 got through, 3 stopped, 1 stopped for other reasons, 6 still in it". An outcome no project had is left out. */
export function stageRecordText(record: StageRecord): string {
  const { stage, gotThrough, stopped, stoppedForOtherReasons, stillIn } = record;
  const isMarket = stage === 'Market';
  const objectives = (n: number) => `${n === 1 ? 'its' : 'their'} objectives`;
  const missed = gotThrough > 0 ? 'did not' : `did not meet ${objectives(stopped)}`;
  const parts: [count: number, text: string][] = [
    [gotThrough, isMarket ? `met ${objectives(gotThrough)}` : 'got through'],
    [stopped, isMarket ? missed : 'stopped'],
    [stoppedForOtherReasons, 'stopped for other reasons'],
    [stillIn, isMarket ? `${stillIn === 1 ? 'has' : 'have'} no Final review yet` : 'still in it'],
  ];
  const outcomes = parts.filter(([count]) => count > 0).map(([count, text]) => `${count} ${text}`);
  return `${finishedCount(record) + stillIn} went in: ${outcomes.join(', ')}`;
}
