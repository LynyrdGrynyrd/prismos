'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { useMemo } from 'react';
import type { MonteCarloResult } from '@/types/monte-carlo';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const fmtUSD = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);

const fmtCompact = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 }).format(n);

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
// Legend renderer
// ---------------------------------------------------------------------------

function PercentileLegend() {
  return (
    <div className="flex gap-4 justify-center text-xs text-muted-foreground mt-2">
      <span className="flex items-center gap-1">
        <span className="inline-block w-5 border-t-2 border-dashed border-amber-500" aria-hidden="true" />
        P10
      </span>
      <span className="flex items-center gap-1">
        <span className="inline-block w-5 border-t-2 border-navy-800" aria-hidden="true" />
        P50 (Median)
      </span>
      <span className="flex items-center gap-1">
        <span className="inline-block w-5 border-t-2 border-dashed border-amber-500" aria-hidden="true" />
        P90
      </span>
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

export function MonteCarloHistogram({ result }: MonteCarloHistogramProps) {
  const { histogram, p10, p50, p90 } = result;
  // A number axis, so the percentile lines land at their values. On a category
  // axis Recharts drops a reference line unless it equals a bin start exactly.
  const bins = useMemo(
    () => histogram.map((bin) => ({ ...bin, binMid: (bin.binStart + bin.binEnd) / 2 })),
    [histogram],
  );
  const domain: [number, number] = [
    histogram[0]?.binStart ?? 0,
    histogram.at(-1)?.binEnd ?? 0,
  ];

  return (
    <div className="space-y-2">
      <p className="sr-only">
        ECV distribution histogram. P10 (downside): {fmtUSD(p10)}. P50 (median): {fmtUSD(p50)}. P90 (upside): {fmtUSD(p90)}.
      </p>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart
          data={bins}
          margin={{ top: 20, right: 16, left: 16, bottom: 0 }}
          barCategoryGap={0}
          aria-label={`ECV distribution histogram. P10: ${fmtUSD(p10)}, P50: ${fmtUSD(p50)}, P90: ${fmtUSD(p90)}`}
          role="img"
        >
          <XAxis
            type="number"
            dataKey="binMid"
            domain={domain}
            tickFormatter={fmtCompact}
            tick={{ fontSize: 10 }}
            tickLine={false}
            interval="preserveStartEnd"
          />
          <YAxis
            tick={{ fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            width={36}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="count" fill="#94a3b8" isAnimationActive={false} />
          <ReferenceLine
            x={p10}
            stroke="#F59E0B"
            strokeDasharray="4 2"
            strokeWidth={1.5}
            label={{ value: 'P10', position: 'top', fontSize: 9, fill: '#F59E0B' }}
          />
          <ReferenceLine
            x={p50}
            stroke="#1e3a5f"
            strokeWidth={2}
            label={{ value: 'P50', position: 'top', fontSize: 9, fill: '#1e3a5f' }}
          />
          <ReferenceLine
            x={p90}
            stroke="#F59E0B"
            strokeDasharray="4 2"
            strokeWidth={1.5}
            label={{ value: 'P90', position: 'top', fontSize: 9, fill: '#F59E0B' }}
          />
          {/* Zero line for reference */}
          <ReferenceLine x={0} stroke="#ef4444" strokeWidth={1} strokeOpacity={0.4} />
          <Legend content={<PercentileLegend />} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
