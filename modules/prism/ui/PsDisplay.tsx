'use client';

import type { LucideIcon } from 'lucide-react';
import { Card, CardContent } from '@/shared/ui/card';
import { cn } from '@/shared/lib/utils';
import type { PrismCalculations } from '@/modules/projects/model';
import { PS_DISCLAIMER, PS_PRISM_LABEL, formatPs, psBand, type PsBand } from '@/modules/prism/model';
import { STATUS_TONE, type StatusTone } from '@/shared/components/status-tone';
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

const PS_BAND_TONE: Record<PsBand, { tone: StatusTone; label: string }> = {
  high: { tone: 'success', label: 'High' },
  moderate: { tone: 'warning', label: 'Moderate' },
  low: { tone: 'danger', label: 'Low' },
};

/** A Ps's band (psBand, in the PRISM model) as a color, an icon and a word. */
export function getPsTone(ps: number): { color: string; bgColor: string; Icon: LucideIcon; label: string } {
  const { tone, label } = PS_BAND_TONE[psBand(ps)];
  const { text, surface, Icon } = STATUS_TONE[tone];
  return { color: text, bgColor: surface, Icon, label };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

const MODEL_LABEL: Record<PrismCalculations['psModel'], string> = {
  lookup: 'Lookup table model',
  linear: 'Linear model',
  logistic: 'Logistic model',
};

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
  const tone = ps === null ? null : { ...getPsTone(ps), value: formatPs(ps) };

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
          {MODEL_LABEL[psModel]}
        </p>

        <p className="mt-3 text-xs italic text-muted-foreground" data-testid="ps-disclaimer">
          {PS_DISCLAIMER}
        </p>
      </CardContent>
    </Card>
  );
}

