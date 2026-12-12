import { keyResultProgress, objectiveProgress, progressPercent, type KeyResult, type Objective } from '@/modules/strategy/model';
import { NO_VALUE, formatNumberWithCommas } from '@/shared/lib/format-utils';

/** A key result's number as shown, "—" when not set. */
export const krAmount = (value: number | null) => (value === null ? NO_VALUE : formatNumberWithCommas(value));

/** "8 → 25 %": where a key result starts and where it aims, with its unit. */
export function krRange(kr: Pick<KeyResult, 'baseline' | 'target' | 'unit'>): string {
  return `${krAmount(kr.baseline)} → ${krAmount(kr.target)}${kr.unit === '' ? '' : ` ${kr.unit}`}`;
}

/** Why a key result has no progress yet. */
export function unmeasuredReason(kr: Pick<KeyResult, 'baseline' | 'target' | 'current'>): string {
  if (kr.target === null) return 'No target';
  if (kr.baseline === null || kr.current === null) return 'Not measured';
  return 'Target equals baseline';
}

/** A key result's progress as a whole percent, or why it has none. */
export function krProgressText(kr: Pick<KeyResult, 'baseline' | 'target' | 'current'>): string {
  const progress = keyResultProgress(kr);
  return progress === null ? unmeasuredReason(kr) : `${progressPercent(progress)}%`;
}

/**
 * The id of an objective's card on /strategy, and so the fragment of a link to it (S-08): prefixed,
 * so it never repeats another id on the page, and encoded, since a legacy id may be any text.
 */
export function objectiveAnchorId(objectiveId: string): string {
  return `objective-${encodeURIComponent(objectiveId)}`;
}

/**
 * An objective's progress in a sentence, as the strategy page tells it: "No key results", "Not
 * measured", "45%" when every key result is measured, else "100% (1 of 3 measured)".
 */
export function objectiveProgressText(objective: Pick<Objective, 'keyResults'>): string {
  if (objective.keyResults.length === 0) return 'No key results';
  const { progress, measured } = objectiveProgress(objective);
  if (progress === null) return 'Not measured';
  const percent = `${progressPercent(progress)}%`;
  return measured === objective.keyResults.length ? percent : `${percent} (${measured} of ${objective.keyResults.length} measured)`;
}
