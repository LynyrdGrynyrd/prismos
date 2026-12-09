'use client';

import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle, MinusCircle, XCircle, type LucideIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';

export type StatusTone = 'success' | 'warning' | 'danger' | 'neutral';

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

const config: Record<StatusTone, { Icon: LucideIcon; classes: string }> = {
  success: {
    Icon: CheckCircle,
    classes: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  },
  warning: {
    Icon: AlertTriangle,
    classes: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  },
  danger: {
    Icon: XCircle,
    classes: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300',
  },
  neutral: {
    Icon: MinusCircle,
    classes: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  },
};

/**
 * Status badge with color + icon encoding. Never color-only per CLAUDE.md.
 */
export function StatusBadge({ tone, icon, children, className }: StatusBadgeProps) {
  const { Icon: toneIcon, classes } = config[tone];
  const Icon = icon ?? toneIcon;

  return (
    <Badge
      variant="outline"
      className={cn(
        'inline-flex items-center gap-1 border-transparent font-medium',
        classes,
        className,
      )}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {children}
    </Badge>
  );
}
