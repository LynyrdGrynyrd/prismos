'use client';

import { CheckCircle, AlertTriangle, XCircle } from 'lucide-react';
import { Card, CardContent } from '@/shared/ui/card';
import { cn } from '@/shared/lib/utils';
import type { PrismCalculations } from '@/modules/projects/model';
import { PS_DISCLAIMER, PS_PRISM_LABEL, formatPs } from '@/modules/prism/model';
import { NO_VALUE } from '@/shared/lib/format-utils';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface PsDisplayProps {
  calculations: PrismCalculations;
}

// ---------------------------------------------------------------------------
// Ps tone — color + icon, never color alone (WCAG AA)
// ---------------------------------------------------------------------------

/**
 * Ps bands: 60% and up High, 40% and up Moderate, else Low. PrismOS convention on the Ps
 * scale, not Cooper's; his gate cut-off is on the PRISM score (`PRISM_GATE_CUTOFF`, 65).
 * Banded as shown, a whole percent: 59.6 reads 60% and is High.
 */
export function getPsTone(ps: number): {
  color: string;
  bgColor: string;
  Icon: typeof CheckCircle;
  label: string;
} {
  if (ps >= 60) {
    return {
      color: 'text-emerald-700 dark:text-emerald-400',
      bgColor: 'bg-emerald-100 dark:bg-emerald-950',
      Icon: CheckCircle,
      label: 'High',
    };
  }
  if (ps >= 40) {
    return {
      color: 'text-amber-700 dark:text-amber-400',
      bgColor: 'bg-amber-100 dark:bg-amber-950',
      Icon: AlertTriangle,
      label: 'Moderate',
    };
  }
  return {
    color: 'text-rose-600 dark:text-rose-400',
    bgColor: 'bg-rose-100 dark:bg-rose-950',
    Icon: XCircle,
    label: 'Low',
  };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Probability of Success (Ps) display — large percentage with color + icon encoding.
 *
 * Green >= 60%, amber 40-60%, red < 40%.
 * Always shows the Ps disclaimer per CLAUDE.md / spec.
 *
 * CRITICAL: Ps != Pc. This displays the PRISM-derived Ps, NOT probability of
 * commercial success (Pc). Never confuse the two.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4).
 */
export function PsDisplay({ calculations }: PsDisplayProps) {
  const { ps, psModel } = calculations;
  const tone = ps === null ? null : { ...getPsTone(Math.round(ps)), value: formatPs(ps) };

  let modelLabel: string;
  if (psModel === 'lookup') {
    modelLabel = 'Lookup table model';
  } else if (psModel === 'linear') {
    modelLabel = 'Linear model';
  } else {
    modelLabel = 'Logistic model';
  }

  return (
    <Card>
      <CardContent className="p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {PS_PRISM_LABEL}
        </p>

        {tone === null ? (
          <p className="mt-3 text-4xl font-bold text-muted-foreground">{NO_VALUE}</p>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', tone.bgColor)}>
              <tone.Icon className={cn('h-5 w-5', tone.color)} aria-hidden="true" />
            </div>
            <p className={cn('text-4xl font-bold tabular-nums', tone.color)}>
              {tone.value}
            </p>
            <span className={cn('text-sm font-medium', tone.color)}>{tone.label}</span>
          </div>
        )}

        <p className="mt-2 text-xs text-muted-foreground">
          {modelLabel}
        </p>

        <p className="mt-3 text-xs italic text-muted-foreground" data-testid="ps-disclaimer">
          {PS_DISCLAIMER}
        </p>
      </CardContent>
    </Card>
  );
}

