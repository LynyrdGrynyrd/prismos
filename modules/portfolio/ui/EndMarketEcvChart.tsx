'use client';

import {
  BarChart,
  Bar,
  Rectangle,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
  useXAxisScale,
  usePlotArea,
} from 'recharts';
import { calculateEcvByEndMarket } from '@/modules/portfolio/model/portfolio-analytics';
import { END_MARKET_LABELS } from '@/modules/projects/model';
import { activeAiAdoptionCount, aiAdoptionNote } from '@/modules/projects/ui/product-scope';
import { formatCurrencyShort, formatCurrencyTick } from '@/shared/lib/format-utils';
import { ChartFrame } from '@/shared/components/ChartFrame';
import type { PrismProject } from '@/modules/projects/model';

interface BarRow {
  name: string;
  ecv: number;
  projectCount: number;
  fill: string;
}

/** A round step (1, 2, 2.5 or 5 times a power of ten) that cuts the range into about four parts. */
function roundStep(range: number): number {
  const raw = range / 4;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  return ([1, 2, 2.5, 5].find((m) => m * magnitude >= raw) ?? 10) * magnitude;
}

/**
 * One market's bar from zero to its ECV, left of zero when negative, with the
 * value past its end. A negative bar too short to hold its value on the left
 * gets it right of zero instead, clear of the axis labels. Reads the axis
 * scale, so it renders inside the chart.
 */
function MarketBar({ y, height, payload }: { y: number; height: number; payload: BarRow }) {
  const xScale = useXAxisScale();
  const plot = usePlotArea();
  if (!xScale || !plot) return null;
  const zero = Number(xScale(0));
  const end = Number(xScale(payload.ecv));
  const negative = payload.ecv < 0;
  const label = formatCurrencyShort(payload.ecv);
  // About 7px a character at 12px.
  const labelLeft = negative && end - 8 - label.length * 7 >= plot.x;
  return (
    <g>
      <Rectangle
        x={Math.min(zero, end)}
        y={y}
        width={Math.abs(end - zero)}
        height={height}
        radius={negative ? [4, 0, 0, 4] : [0, 4, 4, 0]}
        fill={payload.fill}
      />
      <text
        x={labelLeft ? end - 8 : Math.max(zero, end) + 8}
        y={y + height / 2}
        textAnchor={labelLeft ? 'end' : 'start'}
        dominantBaseline="central"
        fontSize={12}
        fill="var(--color-foreground)"
      >
        {label}
      </text>
    </g>
  );
}

/** `compact` rows fit the review pack on two printed pages (A-24). */
export function EndMarketEcvChart({ projects, compact = false }: { projects: PrismProject[]; compact?: boolean }) {
  const { markets, excluded } = calculateEcvByEndMarket(projects);
  const aiNote = aiAdoptionNote(activeAiAdoptionCount(projects));
  if (markets.length === 0) {
    return <ChartFrame title="No Active Project Has Both an End Market and an ECV" notes={aiNote ?? undefined}>{null}</ChartFrame>;
  }

  const total = markets.reduce((sum, m) => sum + m.ecv, 0);
  const leader = markets[0]!;
  const leads = leader.ecv > 0;
  // The title names the leading market, and only its bar leaves gray.
  const rows: BarRow[] = markets.map((m, i) => ({
    name: END_MARKET_LABELS[m.market],
    ecv: m.ecv,
    projectCount: m.projectCount,
    fill: leads && i === 0 ? 'var(--viz-emphasis)' : 'var(--viz-context)',
  }));
  const title = leads
    ? `${END_MARKET_LABELS[leader.market]} Leads With ${formatCurrencyShort(leader.ecv)} of ${formatCurrencyShort(total)} ECV`
    : 'No End Market Has a Positive ECV';

  const low = Math.min(0, ...markets.map((m) => m.ecv));
  const high = Math.max(0, ...markets.map((m) => m.ecv));
  const step = roundStep(Math.max(high - low, 1));
  const first = Math.floor(low / step) * step;
  const last = Math.ceil(high / step) * step;
  const ticks = Array.from({ length: Math.round((last - first) / step) + 1 }, (_, i) => first + i * step);

  const notes = [
    'Active projects with an ECV. A project’s ECV is split evenly across its end markets.',
    excluded > 0 &&
      `${excluded} active project${excluded === 1 ? '' : 's'} without an ECV or an end market ${excluded === 1 ? 'is' : 'are'} not counted.`,
    aiNote,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <ChartFrame
      title={title}
      notes={notes}
      table={{
        columns: [{ label: 'End market' }, { label: 'Projects', numeric: true }, { label: 'ECV', numeric: true }],
        rows: rows.map((r) => [r.name, r.projectCount, formatCurrencyShort(r.ecv)]),
      }}
    >
      <ResponsiveContainer width="100%" height={compact ? Math.max(rows.length * 26 + 40, 100) : Math.max(rows.length * 36 + 40, 120)}>
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 56, bottom: 4, left: 8 }} aria-label={title}>
          <XAxis
            type="number"
            domain={[first, last]}
            ticks={ticks}
            tickFormatter={formatCurrencyTick}
            stroke="var(--viz-axis)"
            tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }}
          />
          {first < 0 && <ReferenceLine x={0} stroke="var(--viz-axis)" />}
          <YAxis
            type="category"
            dataKey="name"
            // Every market keeps its name: Recharts drops labels it thinks too close.
            interval={0}
            width={100}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }}
          />
          <Tooltip
            cursor={{ fill: 'var(--color-muted)' }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as BarRow | undefined;
              if (!active || !row) return null;
              return (
                <div className="rounded-md border bg-background px-3 py-2 text-xs shadow-md">
                  <p className="font-semibold">{row.name}</p>
                  <p>ECV: {formatCurrencyShort(row.ecv)}</p>
                  <p>Projects: {row.projectCount}</p>
                </div>
              );
            }}
          />
          <Bar
            dataKey="ecv"
            isAnimationActive={false}
            shape={(props: { y?: number; height?: number; payload?: BarRow }) =>
              props.payload ? (
                <MarketBar y={props.y ?? 0} height={props.height ?? 0} payload={props.payload} />
              ) : (
                <g />
              )
            }
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
