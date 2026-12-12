'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useIsMobile } from '@/shared/hooks/use-mobile';
import { useStore } from '@/composition/store';
import { isProductProject, type InnovationType, type PrismProject } from '@/modules/projects/model';
import { INNOVATION_TYPE_COLOR } from '@/modules/projects/ui/chart-colors';
import { ChartFrame } from '@/shared/components/ChartFrame';

const DATE = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });

interface Props {
  projects?: PrismProject[];
  /** Pixel width per quarter (default 80). */
  quarterWidth?: number;
}

interface PositionedProject {
  project: PrismProject;
  startMs: number;
  endMs: number;
  isLaunched: boolean;
}

const ROW_HEIGHT = 32;
const ROW_GAP = 6;
const HEADER_HEIGHT = 28;
const LABEL_COL_WIDTH = 180;
/** On a phone the label column narrows so the bars have room. */
const LABEL_COL_WIDTH_NARROW = 112;
const PADDING_X = 8;

/** A lane per innovation type, and one for AI-adoption projects, which have none (S-12). */
type Lane = InnovationType | 'ai-adoption';
const LANES: Lane[] = ['incremental', 'adjacent', 'transformational', 'radical', 'ai-adoption'];
const LANE_LABELS: Record<Lane, string> = {
  incremental: 'Incremental',
  adjacent: 'Adjacent',
  transformational: 'Transformational',
  radical: 'Radical',
  'ai-adoption': 'AI Adoption',
};
const laneOf = (project: PrismProject): Lane => (isProductProject(project) ? project.innovationType : 'ai-adoption');

function quarterStart(date: Date): Date {
  const month = date.getMonth();
  return new Date(date.getFullYear(), month - (month % 3), 1);
}

function nextQuarter(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 3, 1);
}

function quarterLabel(date: Date): string {
  return `Q${Math.floor(date.getMonth() / 3) + 1} '${String(date.getFullYear()).slice(-2)}`;
}

export function ProductRoadmapTimeline({ projects, quarterWidth = 80 }: Props) {
  const storeProjects = useStore((s) => s.prismProjects);
  const all = projects ?? storeProjects;
  // Read once per mount: the title and today line need a stable "now".
  const [now] = useState(() => Date.now());
  const narrow = useIsMobile();
  const labelCol = narrow ? LABEL_COL_WIDTH_NARROW : LABEL_COL_WIDTH;
  const nameLimit = narrow ? 12 : 24;
  const scroller = useRef<HTMLDivElement>(null);
  // Once the user scrolls the timeline, a layout change no longer pulls it back to today.
  const userScrolled = useRef(false);

  const positioned = useMemo<PositionedProject[]>(() => {
    return all
      .filter((p) => Boolean(p.targetLaunchDate) || Boolean(p.actualLaunchDate))
      .map((p) => {
        const launch = p.actualLaunchDate ?? p.targetLaunchDate!;
        return {
          project: p,
          startMs: new Date(p.createdAt).getTime(),
          endMs: new Date(launch).getTime(),
          isLaunched: Boolean(p.actualLaunchDate),
        };
      })
      .filter((p) => p.endMs > p.startMs);
  }, [all]);

  // All layout math memoized — Math.min/max spreads + grouping + row walk
  // were running on every render before. Recompute only when projects or
  // quarter-width change.
  const layout = useMemo(() => {
    if (positioned.length === 0) return null;

    let minMs = Infinity;
    let maxMs = -Infinity;
    for (const p of positioned) {
      if (p.startMs < minMs) minMs = p.startMs;
      if (p.endMs > maxMs) maxMs = p.endMs;
    }

    const startQuarter = quarterStart(new Date(minMs));
    const endQuarter = quarterStart(new Date(maxMs));

    const quarters: Date[] = [];
    for (let q = new Date(startQuarter); q <= endQuarter; q = nextQuarter(q)) {
      quarters.push(new Date(q));
    }
    quarters.push(nextQuarter(quarters[quarters.length - 1]!));

    const totalRangeMs = quarters[quarters.length - 1]!.getTime() - quarters[0]!.getTime();
    const chartWidth = quarters.length * quarterWidth;
    const firstQuarterMs = quarters[0]!.getTime();
    // The last entry closes the range: time spans the gaps between quarter lines,
    // one fewer than the quarters. chartWidth keeps room for the closing label.
    const xForMs = (ms: number) =>
      ((ms - firstQuarterMs) / totalRangeMs) * (quarters.length - 1) * quarterWidth;

    const grouped: Record<Lane, PositionedProject[]> = {
      incremental: [],
      adjacent: [],
      transformational: [],
      radical: [],
      'ai-adoption': [],
    };
    for (const p of positioned) grouped[laneOf(p.project)].push(p);

    type RowLayout =
      | { kind: 'group'; label: string; y: number }
      | { kind: 'project'; project: PositionedProject; y: number };
    const rows: RowLayout[] = [];
    let yCursor = HEADER_HEIGHT;
    for (const group of LANES) {
      const projectsInGroup = grouped[group];
      if (projectsInGroup.length === 0) continue;
      rows.push({ kind: 'group', label: LANE_LABELS[group], y: yCursor });
      yCursor += ROW_HEIGHT;
      for (const project of projectsInGroup) {
        rows.push({ kind: 'project', project, y: yCursor });
        yCursor += ROW_HEIGHT + ROW_GAP;
      }
      yCursor += ROW_GAP;
    }

    return {
      quarters,
      chartWidth,
      xForMs,
      rows,
      svgHeight: yCursor + 8,
      totalWidth: labelCol + chartWidth + PADDING_X * 2,
    };
  }, [positioned, quarterWidth, labelCol]);

  // Open on now: today's line a third of the way in, when the timeline is wider than its box.
  const todayInRange =
    layout !== null && now >= layout.quarters[0]!.getTime() && now <= layout.quarters[layout.quarters.length - 1]!.getTime();
  const todayX = layout === null ? 0 : labelCol + layout.xForMs(now) + PADDING_X;
  useEffect(() => {
    const el = scroller.current;
    if (el && todayInRange && !userScrolled.current) el.scrollLeft = Math.max(0, todayX - el.clientWidth / 3);
  }, [todayInRange, todayX]);

  if (!layout) {
    return (
      <div className="rounded-md border border-dashed bg-muted/30 p-6 text-center">
        <p className="text-sm text-muted-foreground">
          Set a Target Launch Date on at least one project to populate the roadmap.
        </p>
      </div>
    );
  }

  const { quarters, xForMs, rows, svgHeight, totalWidth } = layout;

  // A projected launch whose date has passed leads the title; otherwise the next one does.
  const projected = positioned.filter((p) => !p.isLaunched);
  const late = projected.filter((p) => p.endMs < now);
  const next = projected.filter((p) => p.endMs >= now).sort((a, b) => a.endMs - b.endMs)[0];
  const title =
    late.length === 1
      ? `${late[0]!.project.name} Is Past Its Target Launch`
      : late.length > 1
        ? `${late.length} Projects Are Past Their Target Launch`
        : next
          ? `Next Launch: ${next.project.name}, ${quarterLabel(new Date(next.endMs))}`
          : `${positioned.length - projected.length} Launched, None Projected`;

  return (
    <ChartFrame
      title={title}
      subtitle="Solid bars: launched. Dashed bars: projected."
      table={{
        columns: [
          { label: 'Project' },
          { label: 'Type' },
          { label: 'Start' },
          { label: 'Launch' },
          { label: 'Status' },
        ],
        rows: positioned.map((p) => [
          p.project.name,
          LANE_LABELS[laneOf(p.project)],
          DATE.format(p.startMs),
          DATE.format(p.endMs),
          p.isLaunched ? 'Launched' : p.endMs < now ? 'Past target' : 'Projected',
        ]),
      }}
    >
      {/* Focusable so keyboard users can scroll the timeline when it overflows on small screens. */}
      <div
        ref={scroller}
        onWheel={() => (userScrolled.current = true)}
        onTouchStart={() => (userScrolled.current = true)}
        onPointerDown={() => (userScrolled.current = true)}
        onKeyDown={() => (userScrolled.current = true)}
        className="overflow-x-auto rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        tabIndex={0}
        role="region"
        aria-label="Product roadmap"
      >
        <svg
          role="img"
          aria-label="Product roadmap timeline: project bars by quarter, grouped by innovation type"
          width={totalWidth}
          height={svgHeight}
          className="text-xs"
        >
          {/* Quarter header */}
          {quarters.map((q, idx) => {
            const x = labelCol + idx * quarterWidth + PADDING_X;
            return (
              <g key={`q-${q.getTime()}`}>
                <line
                  x1={x}
                  x2={x}
                  y1={HEADER_HEIGHT - 4}
                  y2={svgHeight - 4}
                  stroke="hsl(var(--border))"
                  strokeWidth={1}
                  strokeDasharray="2 3"
                />
                <text x={x + 4} y={HEADER_HEIGHT - 8} fill="currentColor" className="fill-muted-foreground">
                  {quarterLabel(q)}
                </text>
              </g>
            );
          })}
  
          {todayInRange && (
            <g>
              <line
                x1={todayX}
                x2={todayX}
                y1={HEADER_HEIGHT - 4}
                y2={svgHeight - 4}
                stroke="var(--color-foreground)"
                strokeWidth={1.5}
              />
              <text x={todayX + 4} y={svgHeight - 8} fontWeight={600} fill="var(--color-foreground)">
                Today
              </text>
            </g>
          )}
  
          {/* Rows */}
          {rows.map((row, idx) => {
            if (row.kind === 'group') {
              return (
                <text
                  key={`group-${idx}`}
                  x={PADDING_X}
                  y={row.y + ROW_HEIGHT / 2 + 4}
                  fontWeight={600}
                  fill="currentColor"
                  className="fill-foreground"
                >
                  {row.label}
                </text>
              );
            }
  
            const { project, startMs, endMs, isLaunched } = row.project;
            const xStart = labelCol + xForMs(startMs) + PADDING_X;
            const xEnd = labelCol + xForMs(endMs) + PADDING_X;
            const barWidth = Math.max(2, xEnd - xStart);
            // Outside the innovation-type ramp, an AI tool's bar stays gray.
            const color = isProductProject(project) ? INNOVATION_TYPE_COLOR[project.innovationType].fill : 'var(--viz-context)';
  
            return (
              <g key={`p-${project.id}`}>
                <text
                  x={PADDING_X + 12}
                  y={row.y + ROW_HEIGHT / 2 + 4}
                  fill="currentColor"
                  className="fill-foreground"
                >
                  {project.name.length > nameLimit ? (
                    <>
                      <title>{project.name}</title>
                      {project.name.slice(0, nameLimit - 2) + '…'}
                    </>
                  ) : (
                    project.name
                  )}
                </text>
                <rect
                  x={xStart}
                  y={row.y + 6}
                  width={barWidth}
                  height={ROW_HEIGHT - 12}
                  rx={4}
                  ry={4}
                  fill={color}
                  fillOpacity={isLaunched ? 1 : 0.55}
                  stroke={color}
                  strokeWidth={isLaunched ? 0 : 1.5}
                  strokeDasharray={isLaunched ? undefined : '4 3'}
                >
                  <title>
                    {project.name}: {new Date(startMs).toLocaleDateString()} →{' '}
                    {new Date(endMs).toLocaleDateString()}
                    {isLaunched ? ' (launched)' : ' (projected)'}
                  </title>
                </rect>
              </g>
            );
          })}
        </svg>
      </div>
    </ChartFrame>
  );
}
