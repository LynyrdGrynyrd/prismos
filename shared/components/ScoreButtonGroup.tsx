'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

export interface ScoreButtonGroupProps {
  /** Current selected value (1-10) or null if none selected. */
  value: number | null;
  /** Callback when a score button is clicked. */
  onChange: (score: number) => void;
  /** Accessible label describing what is being scored. */
  label: string;
  /** Whether the group is disabled. */
  disabled?: boolean;
}

const SCORES = Array.from({ length: 10 }, (_, i) => i + 1);

/**
 * Discrete 1-10 scoring buttons. NEVER use a slider for scoring inputs.
 *
 * Desktop: 10 buttons in a single row.
 * Mobile: two rows of 5 to maintain 44px touch targets.
 *
 * A toolbar with one tab stop: on the button last focused while focus is inside, otherwise on
 * the score or else on 1. The arrows wrap and Home and End jump
 * to 1 and 10; they move focus only, so stepping never changes a score. Enter or Space sets
 * the focused score, a digit sets its score and 0 sets 10.
 */
export function ScoreButtonGroup({
  value,
  onChange,
  label,
  disabled = false,
}: ScoreButtonGroupProps) {
  const [focused, setFocused] = useState<number | null>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const tabStop = focused ?? value ?? 1;

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, n: number) => {
    // Browser shortcuts (Ctrl+2, Alt+Left) are not scoring keys.
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const digit = /^[0-9]$/.test(event.key) ? Number(event.key) || 10 : null;
    const target =
      event.key === 'ArrowRight' ? (n % 10) + 1
      : event.key === 'ArrowLeft' ? ((n + 8) % 10) + 1
      : event.key === 'Home' ? 1
      : event.key === 'End' ? 10
      : digit;
    if (target === null) return;
    event.preventDefault();
    buttons.current[target - 1]?.focus();
    if (digit !== null) onChange(digit);
  };

  return (
    <div
      role="toolbar"
      aria-label={label}
      onBlur={(event) => {
        if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setFocused(null);
      }}
      className="grid grid-cols-5 gap-1.5 sm:grid-cols-10"
    >
      {SCORES.map((n) => {
        const isSelected = value === n;
        return (
          <Button
            key={n}
            ref={(button) => {
              buttons.current[n - 1] = button;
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
              'h-11 w-full min-w-[44px] text-sm font-medium tabular-nums',
              isSelected &&
                'bg-navy-800 text-white hover:bg-navy-800/90 dark:bg-amber-500 dark:text-slate-900 dark:hover:bg-amber-500/90',
            )}
          >
            {n}
          </Button>
        );
      })}
    </div>
  );
}
