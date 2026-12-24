'use client';

import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import { Card, CardContent } from '@/shared/ui/card';
import { termIn, TERMS } from '@/shared/lib/terms';
import { CitationLink, type Citation } from './CitationLink';
import { STATUS_TONE, type StatusTone } from './status-tone';
import { Term } from './Term';

export interface KpiCardProps {
  /** Short metric label shown above the value. */
  title: string;
  /** Primary display value (formatted string or number). */
  value: string | number;
  /** Status tone: the left border and, except neutral, an icon beside the value. */
  tone: StatusTone;
  /** Optional line below the value: a benchmark or a status that needs attention. */
  hint?: ReactNode;
  /** Stagger index for card-rise animation delay. */
  index?: number;
  /** Optional citations surfaced as a 📖 affordance next to the title. */
  citations?: readonly Citation[];
  /** What the number measures, shown above the citations; the definition of the title's abbreviation by default. */
  definition?: string;
}

/** The status a tone means, said in words beside its icon: never color alone. Neutral carries no status. */
const TONE_LABEL: Record<Exclude<StatusTone, 'neutral'>, string> = {
  success: 'On track',
  warning: 'Needs attention',
  danger: 'Off track',
  info: 'For information',
};

export function KpiCard({ title, value, tone, hint, index = 0, citations, definition }: KpiCardProps) {
  const term = termIn(title);
  const measures = definition ?? (term && TERMS[term]);
  const status = tone === 'neutral' ? null : { ...STATUS_TONE[tone], label: TONE_LABEL[tone] };
  return (
    <Card
      className={cn(
        'h-full min-w-0 break-inside-avoid border-l-4 shadow-sm opacity-0 animate-card-rise',
        STATUS_TONE[tone].accent,
      )}
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <CardContent className="p-6">
        {/* Two lines kept for every label, so the values line up across a row; a longer label still shows whole. */}
        <div className="flex items-start gap-1">
          <p className="min-h-[2lh] text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            {title}
          </p>
          {citations && citations.length > 0 ? (
            <CitationLink citations={[...citations]} className="shrink-0 text-muted-foreground/70" {...(measures && { definition: measures })} />
          ) : (
            term && <Term id={term} icon />
          )}
        </div>
        <p className="mt-2 flex items-center gap-2 text-3xl font-black text-foreground xl:text-4xl">
          <span className="tabular-nums">{value}</span>
          {status && (
            <>
              <status.Icon className={cn('size-6 shrink-0', status.text)} aria-hidden="true" />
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
