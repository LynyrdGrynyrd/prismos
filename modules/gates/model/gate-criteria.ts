import type { ProcessVariant } from '@/modules/projects/model';
import type { MustMeetCriterion, ShouldMeetCriterion } from './gate-review';
import { RAPID_GATE_CRITERIA } from './rapid-criteria';

/** What a gate asks: each must-meet is Yes or No and all must be Yes for a Go; each should-meet scores 1 to 10, or is Yes or No when it states a threshold. */
export interface GateCriteria {
  mustMeet: readonly string[];
  shouldMeet: readonly string[];
}

/** The answers being given, by the criterion's text, as a review stores them. */
export interface CriteriaAnswers {
  mustMeet: Partial<Record<string, boolean>>;
  shouldMeet: Partial<Record<string, number | boolean>>;
}

/**
 * Whether a criterion states a threshold, such as "MRL ≥ 4": a fact to answer Yes or No, where a 5 of
 * 10 would read as MRL 5. Criteria are the user's own text, so the sign with a number after it is the rule.
 */
export function isThreshold(criterion: string): boolean {
  return /[≥≤<>]=?\s*[$€£]?\s*\.?\d/.test(criterion);
}

/**
 * The criteria a review at `gate` answers: the portfolio's own (Settings), or RAPID's fixed list. The
 * RAPID paper names what each gate looks at and no veto, so those are scored, never must-meet.
 *
 * @see Cooper, R.G. (2017). Winning at New Products, 5th ed. (must-meet criteria are Yes/No, and one No stops the project; should-meet criteria are scored).
 */
export function gateCriteria(
  variant: ProcessVariant,
  gate: number,
  templates: Readonly<Record<string, GateCriteria>>,
): GateCriteria {
  if (variant === 'rapid') return { mustMeet: [], shouldMeet: RAPID_GATE_CRITERIA[gate] ?? [] };
  return templates[String(gate)] ?? { mustMeet: [], shouldMeet: [] };
}

/** The must-meets with no answer yet, and those answered No. */
export function mustMeetGaps(
  criteria: GateCriteria,
  answers: CriteriaAnswers['mustMeet'],
): { unanswered: string[]; notMet: string[] } {
  return {
    unanswered: criteria.mustMeet.filter((criterion) => typeof answers[criterion] !== 'boolean'),
    notMet: criteria.mustMeet.filter((criterion) => answers[criterion] === false),
  };
}

/** Why a plain Go is off the table, in words the meeting can read; null while nothing stands in its way. */
export function goBlockedBy(notMet: readonly string[]): string | null {
  if (notMet.length === 0) return null;
  const named = notMet.map((criterion) => `“${criterion}”`).join(', ');
  return `Go needs every must-meet at Yes, and ${named} ${notMet.length === 1 ? 'is' : 'are'} No. Choose Conditional Go with a condition, Hold, Recycle or Kill.`;
}

/** The criteria as the review stores them, in the gate's order: each with its answer, or as left unanswered. */
export function recordedCriteria(
  criteria: GateCriteria,
  answers: CriteriaAnswers,
): { mustMeet: MustMeetCriterion[]; shouldMeet: ShouldMeetCriterion[] } {
  return {
    mustMeet: criteria.mustMeet.map((criterion) => {
      const met = answers.mustMeet[criterion];
      return met === undefined ? { criterion, unanswered: true } : { criterion, met };
    }),
    shouldMeet: criteria.shouldMeet.map((criterion) => {
      const answer = answers.shouldMeet[criterion];
      if (answer === undefined) return { criterion, unanswered: true };
      return typeof answer === 'boolean' ? { criterion, met: answer } : { criterion, score: answer };
    }),
  };
}

/** Criteria typed one to a line: trimmed, without the blank lines. */
export function criteriaFromLines(text: string): string[] {
  return text.split('\n').map((line) => line.trim()).filter((line) => line !== '');
}

/** The first criterion listed twice; a review keeps its answers by the criterion's text. */
export function repeatedCriterion(list: readonly string[]): string | null {
  return list.find((criterion, index) => list.indexOf(criterion) !== index) ?? null;
}
