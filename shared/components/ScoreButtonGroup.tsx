'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

export interface ScoreButtonGroupProps {
  /** Current selected value (min-10) or null if none selected. */
  value: number | null;
  /** Callback when a score button is clicked. */
  onChange: (score: number) => void;
  /** Accessible label describing what is being scored. */
  label: string;
  /** Whether the group is disabled. */
  disabled?: boolean;
  /** Lowest score: 1 (PRISM, the default) or 0 (VBS anchors, SPARK). */
  min?: 0 | 1;
}

/**
 * Discrete scoring buttons, 1-10 or 0-10. NEVER use a slider for scoring inputs.
 *
 * Wide: one row (10 or 11 buttons). Narrow: rows of 5 (1-10), or as many 44px columns as fit
 * (0-10). A 1-10 row takes its column count from its own width, not the screen's, so a narrow
 * form column on a wide screen still gets rows of 5. Each button is exactly as wide as its column,
 * so buttons never overlap: about 37 x 44px at 320px, the narrowest (32px is the floor for small
 * controls in the touch-target spec, U-09).
 *
 * A toolbar with one tab stop: on the button last focused while focus is inside, otherwise on
 * the score or else on the lowest. The arrows wrap and Home and End jump
 * to the lowest and 10; they move focus only, so stepping never changes a score. Enter or Space
 * sets the focused score and a digit sets its score; 0 sets 10 in 1-10 and 0 in 0-10.
 */
export function ScoreButtonGroup({
  value,
  onChange,
  label,
  disabled = false,
  min = 1,
}: ScoreButtonGroupProps) {
  const [focused, setFocused] = useState<number | null>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const count = 11 - min;
  const scores = Array.from({ length: count }, (_, i) => i + min);
  const tabStop = focused ?? (value !== null && value >= min && value <= 10 ? value : min);

  // The score an arrow, Home or End moves focus to from the button at `index`, or null for any other key.
  const focusTarget = (key: string, index: number): number | null => {
    switch (key) {
      case 'ArrowRight':
        return min + ((index + 1) % count);
      case 'ArrowLeft':
        return min + ((index + count - 1) % count);
      case 'Home':
        return min;
      case 'End':
        return 10;
      default:
        return null;
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, n: number) => {
    // Browser shortcuts (Ctrl+2, Alt+Left) are not scoring keys.
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const typed = /^[0-9]$/.test(event.key) ? Number(event.key) : null;
    const digit = typed === 0 && min === 1 ? 10 : typed;
    const target = focusTarget(event.key, n - min) ?? digit;
    if (target === null) return;
    event.preventDefault();
    buttons.current[target - min]?.focus();
    if (digit !== null) onChange(digit);
  };

  return (
    // 1-10: one row of ten from the 28rem container size (buttons 39px or wider), else rows of 5.
    <div className="@container">
      <div
        role="toolbar"
        aria-label={label}
        onBlur={(event) => {
          if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setFocused(null);
        }}
        className={cn(
          'grid gap-1.5',
          // 0-10: one row of 11 from a 30rem container (buttons 38px or wider), so no 10 is left alone on
          // a second row; narrower, as many 44px columns as fit.
          min === 0
            ? 'grid-cols-[repeat(auto-fit,minmax(44px,1fr))] @[30rem]:grid-cols-11'
            : 'grid-cols-5 @md:grid-cols-10',
        )}
      >
        {scores.map((n) => {
          const isSelected = value === n;
          return (
            <Button
              key={n}
              ref={(button) => {
                buttons.current[n - min] = button;
              }}
              type="button"
              aria-pressed={isSelected}
              aria-label={`Score ${n} of 10`}
              tabIndex={n === tabStop ? 0 : -1}
              variant={isSelected ? 'default' : 'outline'}
              disabled={disabled}
              onClick={() => onChange(n)}
              onFocus={() => setFocused(n)}
              onKeyDown={(event) => onKeyDown(event, n)}
              className={cn(
                'h-11 w-full px-0 text-sm font-medium tabular-nums',
                isSelected &&
                  'bg-navy-800 text-white hover:bg-navy-800/90 dark:bg-amber-500 dark:text-slate-900 dark:hover:bg-amber-500/90',
              )}
            >
              {n}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
