'use client';

import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle, XCircle, type LucideIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Card, CardContent } from '@/shared/ui/card';
import { CitationLink, type Citation } from './CitationLink';

export interface KpiCardProps {
  /** Short metric label shown above the value. */
  title: string;
  /** Primary display value (formatted string or number). */
  value: string | number;
  /** Status tone: the left border and, except slate, an icon beside the value. */
  tone: 'emerald' | 'amber' | 'rose' | 'slate';
  /** Optional line below the value: a benchmark or a status that needs attention. */
  hint?: ReactNode;
  /** Stagger index for card-rise animation delay. */
  index?: number;
  /** Optional citations surfaced as a 📖 affordance next to the title. */
  citations?: readonly Citation[];
  /** What the number measures, shown above the citations. */
  definition?: string;
}

const toneBorder: Record<KpiCardProps['tone'], string> = {
  emerald: 'border-l-warm-emerald-600',
  amber: 'border-l-warm-amber-500',
  rose: 'border-l-warm-rose-600',
  slate: 'border-l-warm-slate-400',
};

/** The status a tone means, as an icon and its text: never color alone. Slate carries no status. */
const toneStatus: Record<Exclude<KpiCardProps['tone'], 'slate'>, { Icon: LucideIcon; label: string; className: string }> = {
  emerald: { Icon: CheckCircle, label: 'On track', className: 'text-emerald-600 dark:text-emerald-400' },
  amber: { Icon: AlertTriangle, label: 'Needs attention', className: 'text-[var(--viz-warning)]' },
  rose: { Icon: XCircle, label: 'Off track', className: 'text-rose-600 dark:text-rose-400' },
};

export function KpiCard({ title, value, tone, hint, index = 0, citations, definition }: KpiCardProps) {
  const status = tone === 'slate' ? null : toneStatus[tone];
  return (
    <Card
      className={cn(
        'h-full min-w-0 border-l-4 shadow-sm opacity-0 animate-card-rise',
        toneBorder[tone],
      )}
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <CardContent className="p-6">
        {/* Two lines kept for every label, so the values line up across a row; a longer label still shows whole. */}
        <div className="flex items-start gap-1">
          <p className="min-h-[2lh] text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            {title}
          </p>
          {citations && citations.length > 0 && (
            <CitationLink citations={[...citations]} className="shrink-0 text-muted-foreground/70" {...(definition && { definition })} />
          )}
        </div>
        <p className="mt-2 flex items-center gap-2 text-3xl font-black text-foreground xl:text-4xl">
          <span className="tabular-nums">{value}</span>
          {status && (
            <>
              <status.Icon className={cn('size-6 shrink-0', status.className)} aria-hidden="true" />
              <span className="sr-only">{status.label}</span>
            </>
          )}
        </p>
        {hint ? (
          <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
