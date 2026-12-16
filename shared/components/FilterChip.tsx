'use client';

import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';

interface FilterChipProps {
  /** Whether this chip is the active filter: filled, and aria-pressed. */
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  /** How many items the filter holds, shown in a small count beside the label. */
  count?: number;
}

/** A filter toggle in a role="group" row: no tab panel follows, so no tab roles (C-07). */
export function FilterChip({ active, onClick, children, count }: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
        active ? 'bg-foreground text-background' : 'bg-muted text-muted-foreground hover:bg-muted/80',
      )}
    >
      {children}
      {count !== undefined && ' '}
      {count !== undefined && (
        <span
          className={cn(
            'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-semibold',
            active ? 'bg-background/20 text-background' : 'bg-background text-foreground',
          )}
        >
          {count}
        </span>
      )}
    </button>
  );
}
