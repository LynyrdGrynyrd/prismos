'use client';

import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';

export interface KpiCardProps {
  /** Short metric label shown above the value. */
  title: string;
  /** Primary display value (formatted string or number). */
  value: string | number;
  /** Lucide icon rendered top-left. */
  icon: LucideIcon;
  /** Color tone for the icon background. */
  tone: 'indigo' | 'emerald' | 'amber' | 'rose' | 'slate';
  /** Optional hint text shown below the value. */
  hint?: string;
}

const toneStyles: Record<KpiCardProps['tone'], { bg: string; icon: string }> = {
  indigo: { bg: 'bg-indigo-100 dark:bg-indigo-950', icon: 'text-indigo-600 dark:text-indigo-400' },
  emerald: { bg: 'bg-emerald-100 dark:bg-emerald-950', icon: 'text-emerald-600 dark:text-emerald-400' },
  amber: { bg: 'bg-amber-100 dark:bg-amber-950', icon: 'text-amber-700 dark:text-amber-400' },
  rose: { bg: 'bg-rose-100 dark:bg-rose-950', icon: 'text-rose-600 dark:text-rose-400' },
  slate: { bg: 'bg-slate-100 dark:bg-slate-800', icon: 'text-slate-600 dark:text-slate-400' },
};

export function KpiCard({ title, value, icon: Icon, tone, hint }: KpiCardProps) {
  const { bg, icon: iconColor } = toneStyles[tone];

  return (
    <Card className="shadow-sm">
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {title}
            </p>
            <p className="mt-2 text-2xl font-bold tabular-nums">{value}</p>
            {hint ? (
              <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
            ) : null}
          </div>
          <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-md', bg)}>
            <Icon className={cn('h-5 w-5', iconColor)} aria-hidden="true" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
