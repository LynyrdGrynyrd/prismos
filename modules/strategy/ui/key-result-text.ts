import { keyResultProgress, progressPercent, type KeyResult } from '@/modules/strategy/model';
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
