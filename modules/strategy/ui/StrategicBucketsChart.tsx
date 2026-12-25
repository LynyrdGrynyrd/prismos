'use client';

import {
  BarChart,
  Bar,
  Rectangle,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  useXAxisScale,
} from 'recharts';
import Link from 'next/link';
import { useStore } from '@/composition/store';
import { calculateBucketAllocation } from '@/modules/strategy/model/bucket-allocation';
import { ChartFrame } from '@/shared/components/ChartFrame';
import { formatResources, NO_VALUE } from '@/shared/lib/format-utils';
import { wholePercents } from '@/shared/lib/whole-percents';
import type { PrismProject } from '@/modules/projects/model';
import { aiAdoptionNote } from '@/modules/projects/ui/product-scope';
import type { StrategicBucket } from '@/modules/strategy/model/strategic-buckets';

interface ChartRow {
  name: string;
  target: number;
  /** Rounded share of resources remaining. */
  actual: number;
  resources: number;
}

interface BarRow extends ChartRow {
  fill: string;
}

/** Gaps this small (percentage points) count as on target. */
const ON_TARGET = 5;
const TICKS = [0, 25, 50, 75, 100];

/** "1 on-hold project" or "2 on-hold projects". */
function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** About 7 px per character at the label's 12 px size. */
const LABEL_CHAR_WIDTH = 7;
const MARGIN_RIGHT = 48;

/**
 * The actual-share label: "38% actual" on the first row (to pair with "Target"), else "38%".
 * It starts 6 px past the bar, or 12 px past the target tick when the tick sits within the
 * label's width (plus 12 px) beyond the bar, so it never crowds the tick and reads as the
 * target. The first row drops "actual" when the long label would run past `limit`.
 */
export function placeBucketLabel({
  barEnd,
  tickX,
  actual,
  first,
  limit,
}: {
  barEnd: number;
  tickX: number;
  actual: number;
  first: boolean;
  limit: number;
}): { x: number; text: string } {
  const at = (text: string) => {
    const width = text.length * LABEL_CHAR_WIDTH;
    return tickX >= barEnd && tickX <= barEnd + width + 12 ? tickX + 12 : barEnd + 6;
  };
  const long = `${actual}% actual`;
  if (first && at(long) + long.length * LABEL_CHAR_WIDTH <= limit) return { x: at(long), text: long };
  const short = `${actual}%`;
  return { x: at(short), text: short };
}

/**
 * One bucket: the actual bar, a tick at the target, and the actual share beside the bar. Reads the axis scale, so it renders as a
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
  const label = placeBucketLabel({
    barEnd: x + width,
    tickX: targetX,
    actual: payload.actual,
    first,
    limit: Number(xScale(100)) + MARGIN_RIGHT,
  });

  return (
    <g>
      <Rectangle x={x} y={y} width={width} height={height} radius={[0, 4, 4, 0]} fill={payload.fill} />
      {/* A gap in the card's color keeps the target visible on a dark bar that runs past it. */}
      {[
        { stroke: 'var(--color-card)', strokeWidth: 6 },
        { stroke: 'var(--color-foreground)', strokeWidth: 2 },
      ].map((line) => (
        <line key={line.stroke} x1={targetX} x2={targetX} y1={y - 4} y2={y + height + 4} {...line} />
      ))}
      {first && (
        <text x={targetX} y={y - 8} textAnchor="middle" fontSize={11} fill="var(--color-muted-foreground)">
          Target
        </text>
      )}
      <text
        x={label.x}
        y={y + height / 2}
        dominantBaseline="central"
        fontSize={12}
        fill="var(--color-foreground)"
      >
        {label.text}
      </text>
    </g>
  );
}

interface StrategicBucketsChartProps {
  projects?: PrismProject[];
  buckets?: StrategicBucket[];
  /** Shorter rows, so the review pack prints on two Letter pages. */
  compact?: boolean;
}

export function StrategicBucketsChart({ projects, buckets, compact = false }: StrategicBucketsChartProps) {
  const storeBuckets = useStore((s) => s.portfolioSettings.strategicBuckets);
  const storeProjects = useStore((s) => s.prismProjects);
  const resolvedBuckets = buckets ?? storeBuckets;
  const resolvedProjects = projects ?? storeProjects;

  if (!resolvedBuckets || resolvedBuckets.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Set strategic bucket targets on the{' '}
        <Link href="/strategy" className="underline underline-offset-2 hover:text-primary">
          Strategy page
        </Link>
        .
      </p>
    );
  }

  const allocation = calculateBucketAllocation(resolvedProjects, resolvedBuckets);
  const { unit, excluded } = allocation;
  const notes = [
    excluded.onHold > 0 && `Excludes ${count(excluded.onHold, 'on-hold project', 'on-hold projects')}.`,
    excluded.otherUnit > 0 &&
      `Excludes ${count(excluded.otherUnit, 'project', 'projects')} counted in ${unit === 'dollars' ? 'person-days' : 'dollars'}.`,
    excluded.noBucket > 0 &&
      `Excludes ${count(excluded.noBucket, 'project whose innovation type has', 'projects whose innovation type has')} no bucket.`,
    aiAdoptionNote(excluded.aiAdoption),
  ].filter(Boolean).join(' ') || undefined;

  if (allocation.buckets.some((b) => b.actualPercent === null)) {
    return (
      <ChartFrame
        title="No Active Project Has Resources Remaining"
        notes={notes}
        table={{
          columns: [
            { label: 'Bucket' },
            { label: 'Target', numeric: true },
            { label: 'Actual', numeric: true },
            { label: 'Resources remaining', numeric: true },
          ],
          rows: allocation.buckets.map((b) => [b.bucketName, `${b.targetPercent}%`, NO_VALUE, NO_VALUE]),
        }}
      >
        {null}
      </ChartFrame>
    );
  }

  const shares = wholePercents(allocation.buckets.map((bucket) => bucket.resources));
  const data: ChartRow[] = allocation.buckets.map((bucket, i) => ({
    name: bucket.bucketName,
    target: bucket.targetPercent,
    actual: shares[i]!,
    resources: bucket.resources,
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

  return (
    <ChartFrame
      title={title}
      subtitle={`Share of resources remaining, ${unit}`}
      notes={notes}
      table={{
        columns: [
          { label: 'Bucket' },
          { label: 'Target', numeric: true },
          { label: 'Actual', numeric: true },
          { label: 'Gap (points)', numeric: true },
          { label: 'Resources remaining', numeric: true },
        ],
        rows: data.map((d, i) => {
          const gap = Math.round(gaps[i] ?? 0);
          return [d.name, `${d.target}%`, `${d.actual}%`, gap > 0 ? `+${gap}` : `${gap}`, formatResources(d.resources, unit)];
        }),
      }}
    >
      <ResponsiveContainer width="100%" height={compact ? Math.max(rows.length * 34 + 40, 110) : Math.max(rows.length * 48 + 40, 140)}>
        <BarChart data={rows} layout="vertical" margin={{ top: 18, right: MARGIN_RIGHT, bottom: 4, left: 8 }} aria-label={title}>
          <XAxis
            type="number"
            domain={[0, 100]}
            ticks={TICKS}
            tickFormatter={(v: number) => `${v}%`}
            stroke="var(--viz-axis)"
            tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }}
          />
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
                  <p>Resources remaining: {formatResources(row.resources, unit)}</p>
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
