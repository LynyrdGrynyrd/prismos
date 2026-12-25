'use client';

import type { ComponentProps, KeyboardEvent, ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import { radioArrowIndex } from '@/shared/lib/radio-arrow';

export interface RadioPill<T extends string> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
  /** Replaces the plain look of a chosen pill. */
  selectedClass?: string;
}

/**
 * One choice of a few, as buttons: a radio group with one tab stop, where the arrows move the choice.
 * With `clearable`, a click on the chosen one takes it back (null).
 */
export function RadioPills<T extends string>({
  options,
  value,
  onChange,
  clearable = false,
  pillClass = 'min-h-8 border px-3 py-1.5 text-xs font-medium',
  className,
  ...group
}: {
  options: readonly RadioPill<T>[];
  value: T | null;
  onChange: (value: T | null) => void;
  clearable?: boolean;
  pillClass?: string;
} & Omit<ComponentProps<'div'>, 'onChange' | 'role' | 'children'>) {
  const enabled = options.filter((option) => !option.disabled);
  const tabStop = enabled.some((option) => option.value === value) ? value : enabled[0]?.value;

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, option: RadioPill<T>) => {
    const to = radioArrowIndex(event.key, enabled.indexOf(option), enabled.length);
    if (to === null) return;
    event.preventDefault();
    onChange(enabled[to]!.value);
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]:not(:disabled)')[to]?.focus();
  };

  return (
    <div role="radiogroup" className={cn('flex flex-wrap gap-1.5', className)} {...group}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={option.disabled}
            tabIndex={option.value === tabStop ? 0 : -1}
            onClick={() => onChange(selected && clearable ? null : option.value)}
            onKeyDown={(event) => onKeyDown(event, option)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
              pillClass,
              selected
                ? (option.selectedClass ?? 'border-foreground bg-foreground text-background')
                : 'border-input bg-background text-muted-foreground enabled:hover:border-muted-foreground',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
