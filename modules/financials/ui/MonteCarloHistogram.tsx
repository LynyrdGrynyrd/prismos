'use client';

import { useMemo } from 'react';
import type { MonteCarloResult } from '@/modules/financials/model/monte-carlo-schema';
import { formatCurrency, formatCurrencyTick } from '@/shared/lib/format-utils';
import { ChartFrame } from '@/shared/components/ChartFrame';
import { linearScale, roundStep, ticksWithin } from '@/shared/components/charts/scale';
import { cn } from '@/shared/lib/utils';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface MonteCarloHistogramProps {
  result: MonteCarloResult;
  /** What the runs vary and what they leave out: the title alone reads as the project's own chance. */
  notes: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function MonteCarloHistogram({ result, notes }: MonteCarloHistogramProps) {
  const { histogram, p10, p50, p90, probabilityPositive, iterations } = result;
  // Plain HTML (U-31): the bins are equal and span lo to hi, so a dollar value sits at its share of
  // that span, and bars, lines and ticks all place by percent; text stays crisp at any width.
  // Bins at or above $0 carry the color, so the colored area is the share the title states.
  const bins = useMemo(
    () =>
      histogram.map((bin) => {
        const binMid = (bin.binStart + bin.binEnd) / 2;
        return { ...bin, binMid, fill: binMid >= 0 ? 'var(--viz-emphasis)' : 'var(--viz-context)' };
      }),
    [histogram],
  );
  const lo = histogram[0]?.binStart ?? 0;
  const hi = histogram.at(-1)?.binEnd ?? 0;
  const tallest = Math.max(1, ...histogram.map((bin) => bin.count));
  /** Where a dollar value sits, as a percent of the axis. */
  const at = linearScale([lo, hi], [0, 100]);
  const ticks = ticksWithin(lo, hi, roundStep(lo, hi));
  const runs = iterations.toLocaleString();
  let title = `ECV Is Positive in ${Math.round(probabilityPositive * 100)}% of ${runs} Runs`;
  if (probabilityPositive === 1) title = `ECV Is Positive in All ${runs} Runs`;
  else if (probabilityPositive === 0) title = `ECV Is Negative in All ${runs} Runs`;

  return (
    <ChartFrame
      title={title}
      subtitle="Runs by ECV ($); lines mark P10, P50 (median) and P90"
      notes={notes}
      table={{
        columns: [{ label: 'ECV range' }, { label: 'Runs', numeric: true }],
        rows: histogram.map((bin) => [
          `${formatCurrencyTick(bin.binStart)} to ${formatCurrencyTick(bin.binEnd)}`,
          bin.count.toLocaleString(),
        ]),
      }}
    >
      {/* The inset keeps a centered tick label at either end inside the card. */}
      <div role="img" aria-label={title} className="flex flex-col gap-1 px-6 pt-5">
        <div className="relative h-[180px]">
          <div className="absolute inset-0 flex items-end gap-px">
            {bins.map((bin) => (
              <div
                key={bin.binStart}
                title={`${formatCurrency(bin.binStart)} – ${formatCurrency(bin.binEnd)}: ${bin.count.toLocaleString()} runs`}
                className="flex-1 [print-color-adjust:exact]"
                style={{ height: `${(bin.count / tallest) * 100}%`, background: bin.fill }}
              />
            ))}
          </div>
          {/* $0 divides loss from gain; drawn only when the runs span it. */}
          {lo < 0 && hi > 0 && <Line at={at(0)} className="border-l border-[var(--viz-axis)]" />}
          <Line at={at(p10)} label="P10" className="border-l-[1.5px] border-dashed border-muted-foreground" />
          <Line at={at(p50)} label="P50" className="border-l-2 border-foreground" />
          <Line at={at(p90)} label="P90" className="border-l-[1.5px] border-dashed border-muted-foreground" />
        </div>
        <div className="relative h-4 border-t border-[var(--viz-axis)]">
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute top-0.5 -translate-x-1/2 whitespace-nowrap text-xs text-muted-foreground"
              style={{ left: `${at(tick)}%` }}
            >
              {formatCurrencyTick(tick)}
            </span>
          ))}
        </div>
      </div>
    </ChartFrame>
  );
}

/** A vertical line across the plot at `at` percent, with an optional label above it. */
function Line({ at, label, className }: { at: number; label?: string; className: string }) {
  return (
    <div className={cn('absolute inset-y-0', className)} style={{ left: `${at}%` }}>
      {label && (
        <span className="absolute -top-5 -translate-x-1/2 text-xs text-foreground">{label}</span>
      )}
    </div>
  );
}
