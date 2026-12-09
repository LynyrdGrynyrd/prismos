'use client';

import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from 'recharts';
import { useMemo } from 'react';
import type { MonteCarloResult } from '@/modules/financials/model/monte-carlo-schema';
import { formatCurrencyTick } from '@/shared/lib/format-utils';
import { ChartFrame } from '@/shared/components/ChartFrame';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const fmtUSD = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);

// ---------------------------------------------------------------------------
// Custom tooltip
// ---------------------------------------------------------------------------

interface TooltipPayload {
  value: number;
  payload?: { binStart: number; binEnd: number; count: number };
}

function CustomTooltip({ active, payload }: { active?: boolean; payload?: TooltipPayload[] }) {
  if (!active || !payload?.length) return null;
  const bin = payload[0]?.payload;
  if (!bin) return null;
  return (
    <div className="rounded-md border bg-background px-3 py-2 text-xs shadow-md">
      <p className="font-medium">{fmtUSD(bin.binStart)} – {fmtUSD(bin.binEnd)}</p>
      <p className="text-muted-foreground">{bin.count.toLocaleString()} simulations</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface MonteCarloHistogramProps {
  result: MonteCarloResult;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

const percentileLabel = (value: string) => ({
  value,
  position: 'top' as const,
  fontSize: 11,
  fill: 'var(--color-foreground)',
});

export function MonteCarloHistogram({ result }: MonteCarloHistogramProps) {
  const { histogram, p10, p50, p90, probabilityPositive, iterations } = result;
  // A number axis, so the percentile lines land at their values. On a category
  // axis Recharts drops a reference line unless it equals a bin start exactly.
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
  // About five ticks on a 1, 2 or 5 step, so they land on round dollar amounts. The step
  // is never finer than a label prints (one decimal of $K, $M or $B), so no two read alike.
  const reach = Math.max(Math.abs(lo), Math.abs(hi));
  const finest = reach >= 1e9 ? 1e8 : reach >= 1e6 ? 1e5 : reach >= 1e3 ? 100 : 1;
  const rawStep = Math.max((hi - lo) / 5, finest);
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const step = ([1, 2, 5, 10].find((m) => m * magnitude >= rawStep) ?? 10) * magnitude;
  const firstTick = Math.ceil(lo / step);
  const ticks = Array.from(
    { length: Math.max(0, Math.floor(hi / step) - firstTick + 1) },
    (_, i) => (firstTick + i) * step,
  );
  const title =
    probabilityPositive === 1
      ? `ECV Is Positive in All ${iterations.toLocaleString()} Runs`
      : probabilityPositive === 0
        ? `ECV Is Negative in All ${iterations.toLocaleString()} Runs`
        : `ECV Is Positive in ${Math.round(probabilityPositive * 100)}% of ${iterations.toLocaleString()} Runs`;

  return (
    <ChartFrame
      title={title}
      subtitle="Runs by ECV ($); lines mark P10, P50 (median) and P90"
      table={{
        columns: [{ label: 'ECV range' }, { label: 'Runs', numeric: true }],
        rows: histogram.map((bin) => [
          `${formatCurrencyTick(bin.binStart)} to ${formatCurrencyTick(bin.binEnd)}`,
          bin.count.toLocaleString(),
        ]),
      }}
    >
      <ResponsiveContainer width="100%" height={220}>
        <BarChart
          data={bins}
          margin={{ top: 20, right: 16, left: 16, bottom: 0 }}
          barCategoryGap={1}
          aria-label={`ECV distribution histogram. P10: ${fmtUSD(p10)}, P50: ${fmtUSD(p50)}, P90: ${fmtUSD(p90)}`}
          role="img"
        >
          <XAxis
            type="number"
            dataKey="binMid"
            domain={[lo, hi]}
            ticks={ticks}
            tickFormatter={formatCurrencyTick}
            stroke="var(--viz-axis)"
            tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }}
            tickLine={false}
            interval="preserveStartEnd"
          />
          <YAxis hide />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'var(--color-muted)' }} />
          <Bar dataKey="count" isAnimationActive={false}>
            {bins.map((bin) => (
              <Cell key={bin.binStart} fill={bin.fill} />
            ))}
          </Bar>
          {/* $0 divides loss from gain; drawn only when the runs span it. */}
          <ReferenceLine x={0} stroke="var(--viz-axis)" strokeWidth={1} />
          <ReferenceLine
            x={p10}
            stroke="var(--color-muted-foreground)"
            strokeDasharray="4 2"
            strokeWidth={1.5}
            label={percentileLabel('P10')}
          />
          <ReferenceLine
            x={p50}
            stroke="var(--color-foreground)"
            strokeWidth={2}
            label={percentileLabel('P50')}
          />
          <ReferenceLine
            x={p90}
            stroke="var(--color-muted-foreground)"
            strokeDasharray="4 2"
            strokeWidth={1.5}
            label={percentileLabel('P90')}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
