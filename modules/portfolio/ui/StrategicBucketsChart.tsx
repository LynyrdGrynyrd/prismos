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
} from 'recharts';
import { useStore } from '@/composition/store';
import { calculateBucketAllocation } from '@/modules/portfolio/model/portfolio-analytics';
import { ChartFrame } from '@/shared/components/ChartFrame';
import type { PrismProject } from '@/modules/projects/model';
import type { StrategicBucket } from '@/modules/portfolio/model/prism-portfolio';

interface ChartRow {
  name: string;
  target: number;
  actual: number;
  /** Pipeline ECV in the bucket; when every bucket's is 0, actual is a count share. */
  ecv: number;
}

interface BarRow extends ChartRow {
  fill: string;
}

/** Gaps this small (percentage points) count as on target. */
const ON_TARGET = 5;
const TICK_STEP = 25;

/**
 * One bucket: the actual bar, a tick at the target, and the actual share past
 * whichever ends further right. Reads the axis scale, so it renders as a
 * component inside the chart rather than as a plain shape function.
 */
function BucketMark({
  x,
  y,
  width,
  height,
  payload,
  first,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  payload: BarRow;
  first: boolean;
}) {
  const xScale = useXAxisScale();
  if (!xScale) return null;
  const targetX = Number(xScale(payload.target));
  const end = Math.max(x + width, targetX);

  return (
    <g>
      <Rectangle x={x} y={y} width={width} height={height} radius={[0, 4, 4, 0]} fill={payload.fill} />
      <line
        x1={targetX}
        x2={targetX}
        y1={y - 4}
        y2={y + height + 4}
        stroke="var(--color-foreground)"
        strokeWidth={2}
      />
      {first && (
        <text x={targetX} y={y - 8} textAnchor="middle" fontSize={11} fill="var(--color-muted-foreground)">
          Target
        </text>
      )}
      <text
        x={end + 8}
        y={y + height / 2}
        dominantBaseline="central"
        fontSize={12}
        fill="var(--color-foreground)"
      >
        {payload.actual}%
      </text>
    </g>
  );
}

interface StrategicBucketsChartProps {
  data?: ChartRow[];
  projects?: PrismProject[];
  buckets?: StrategicBucket[];
}

export function StrategicBucketsChart({ data: providedData, projects, buckets }: StrategicBucketsChartProps) {
  const storeBuckets = useStore((s) => s.portfolioSettings.strategicBuckets);
  const storeProjects = useStore((s) => s.prismProjects);
  const resolvedBuckets = buckets ?? storeBuckets;
  const resolvedProjects = projects ?? storeProjects;

  if (!resolvedBuckets || resolvedBuckets.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Configure strategic bucket targets in Settings &rarr; Portfolio.
      </p>
    );
  }

  const data: ChartRow[] =
    providedData ??
    calculateBucketAllocation(resolvedProjects, resolvedBuckets).map((bucket) => ({
      name: bucket.bucketName,
      target: bucket.targetPercent,
      actual: Math.round(bucket.actualPercent),
      ecv: bucket.totalEcv,
    }));

  // The title names the bucket furthest from its target, and only that bar leaves gray.
  const gaps = data.map((d) => d.actual - d.target);
  const worst = gaps.reduce((w, g, i) => (Math.abs(g) > Math.abs(gaps[w] ?? 0) ? i : w), 0);
  const worstGap = gaps[worst] ?? 0;
  const offTarget = Math.abs(worstGap) > ON_TARGET;
  const rows: BarRow[] = data.map((d, i) => ({
    ...d,
    fill: offTarget && i === worst ? 'var(--viz-emphasis)' : 'var(--viz-context)',
  }));
  const title = offTarget
    ? `${data[worst]?.name} Is ${Math.round(Math.abs(worstGap))} Points ${worstGap > 0 ? 'Over' : 'Under'} Target`
    : `Every Bucket Is Within ${ON_TARGET} Points of Target`;
  const countBasis = data.reduce((s, d) => s + d.ecv, 0) === 0;
  // Round 25-point ticks. A bucket whose projects sum to a negative ECV has a negative share.
  const first = Math.floor(Math.min(0, ...data.map((d) => d.actual)) / TICK_STEP) * TICK_STEP;
  const last = Math.ceil(Math.max(100, ...data.map((d) => Math.max(d.actual, d.target))) / TICK_STEP) * TICK_STEP;
  const ticks = Array.from({ length: (last - first) / TICK_STEP + 1 }, (_, i) => first + i * TICK_STEP);

  return (
    <ChartFrame
      title={title}
      notes={
        countBasis
          ? 'Actual is each bucket’s share of active projects: pipeline ECV totals $0.'
          : 'Actual is each bucket’s share of pipeline ECV.'
      }
      table={{
        columns: [
          { label: 'Bucket' },
          { label: 'Target', numeric: true },
          { label: 'Actual', numeric: true },
          { label: 'Gap (points)', numeric: true },
        ],
        rows: data.map((d, i) => {
          const gap = Math.round(gaps[i] ?? 0);
          return [d.name, `${d.target}%`, `${d.actual}%`, gap > 0 ? `+${gap}` : `${gap}`];
        }),
      }}
    >
      <ResponsiveContainer width="100%" height={Math.max(rows.length * 48 + 40, 140)}>
        <BarChart data={rows} layout="vertical" margin={{ top: 18, right: 48, bottom: 4, left: 8 }}>
          <XAxis
            type="number"
            domain={[first, last]}
            ticks={ticks}
            tickFormatter={(v: number) => `${v}%`}
            stroke="var(--viz-axis)"
            tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }}
          />
          {first < 0 && <ReferenceLine x={0} stroke="var(--viz-axis)" />}
          <YAxis
            type="category"
            dataKey="name"
            width={120}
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
                  <p>Target: {row.target}%</p>
                  <p>Actual: {row.actual}%</p>
                </div>
              );
            }}
          />
          <Bar
            dataKey="actual"
            isAnimationActive={false}
            shape={(props: { x?: number; y?: number; width?: number; height?: number; payload?: BarRow; index?: number }) =>
              props.payload ? (
                <BucketMark
                  x={props.x ?? 0}
                  y={props.y ?? 0}
                  width={props.width ?? 0}
                  height={props.height ?? 0}
                  payload={props.payload}
                  first={props.index === 0}
                />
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
