'use client';

import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { STATUS_TONE, type StatusTone } from './status-tone';

export type { StatusTone } from './status-tone';

export interface StatusBadgeProps {
  /** Semantic status controlling icon + color. */
  tone: StatusTone;
  /** Replaces the tone's icon, as the budget badges' trend arrows do. */
  icon?: LucideIcon;
  /** Display label. */
  children: ReactNode;
  /** Additional CSS classes. */
  className?: string;
}

/**
 * Status badge with color + icon encoding. Never color-only per CLAUDE.md.
 */
export function StatusBadge({ tone, icon, children, className }: StatusBadgeProps) {
  const { Icon: toneIcon, pill } = STATUS_TONE[tone];
  const Icon = icon ?? toneIcon;

  return (
    <Badge
      variant="outline"
      className={cn(
        'inline-flex items-center gap-1 border-transparent font-medium',
        pill,
        className,
      )}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {children}
    </Badge>
  );
}
