'use client';

import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import { Card, CardContent } from '@/shared/ui/card';
import { CitationLink, type Citation } from './CitationLink';

export interface KpiCardProps {
  /** Short metric label shown above the value. */
  title: string;
  /** Primary display value (formatted string or number). */
  value: string | number;
  /** Color tone for the left-border accent. */
  tone: 'indigo' | 'emerald' | 'amber' | 'rose' | 'slate';
  /** Optional line below the value: a benchmark or a status that needs attention. */
  hint?: ReactNode;
  /** Stagger index for card-rise animation delay. */
  index?: number;
  /** Optional citations surfaced as a 📖 affordance next to the title. */
  citations?: readonly Citation[];
}

const toneBorder: Record<KpiCardProps['tone'], string> = {
  indigo: 'border-l-[#6366f1]',
  emerald: 'border-l-warm-emerald-600',
  amber: 'border-l-warm-amber-500',
  rose: 'border-l-warm-rose-600',
  slate: 'border-l-warm-slate-400',
};

export function KpiCard({ title, value, tone, hint, index = 0, citations }: KpiCardProps) {
  return (
    <Card
      className={cn(
        'border-l-4 shadow-sm opacity-0 animate-card-rise',
        toneBorder[tone],
      )}
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <CardContent className="p-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          {title}
          {citations && citations.length > 0 && (
            <CitationLink citations={[...citations]} className="text-muted-foreground/70" />
          )}
        </p>
        <p className="mt-2 text-5xl font-black tabular-nums text-foreground">{value}</p>
        {hint ? (
          <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
