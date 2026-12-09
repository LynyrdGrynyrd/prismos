'use client';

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

/**
 * Discrete 1-10 scoring buttons. NEVER use a slider for scoring inputs.
 *
 * Desktop: 10 buttons in a single row.
 * Mobile: two rows of 5 to maintain 44px touch targets.
 *
 * Keyboard navigable via Tab + Enter/Space.
 */
export function ScoreButtonGroup({
  value,
  onChange,
  label,
  disabled = false,
}: ScoreButtonGroupProps) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid grid-cols-5 gap-1.5 sm:grid-cols-10"
    >
      {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
        const isSelected = value === n;
        return (
          <Button
            key={n}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={`Score ${n} of 10`}
            variant={isSelected ? 'default' : 'outline'}
            disabled={disabled}
            onClick={() => onChange(n)}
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
