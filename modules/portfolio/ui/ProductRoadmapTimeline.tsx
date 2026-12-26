'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useIsMobile } from '@/shared/hooks/use-mobile';
import { isProductProject, PROJECT_LANE_LABELS, PROJECT_LANES, projectLane, projectStart, type PrismProject, type ProjectLane } from '@/modules/projects/model';
import { INNOVATION_TYPE_COLOR } from '@/modules/projects/ui/chart-colors';
import { ChartFrame } from '@/shared/components/ChartFrame';
import { formatDate } from '@/shared/lib/format-utils';
import { PAPER_WIDTH, usePrinting } from './use-printing';

const DATE = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });

interface Props {
  projects: PrismProject[];
}

interface PositionedProject {
  project: PrismProject;
  startMs: number;
  endMs: number;
  isLaunched: boolean;
  /** As the table and the bar's tooltip show them. */
  startLabel: string;
  launchLabel: string;
}

/** Pixels per quarter: as wide as fits the box with every quarter in view, between these; past that it scrolls. */
const QUARTER_WIDTH_MIN = 44;
const QUARTER_WIDTH_MAX = 80;
const ROW_HEIGHT = 32;
const ROW_GAP = 6;
const HEADER_HEIGHT = 28;
const LABEL_COL_WIDTH = 180;
/** On a phone the label column narrows so the bars have room. */
const LABEL_COL_WIDTH_NARROW = 112;
const PADDING_X = 8;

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

export function ProductRoadmapTimeline({ projects }: Props) {
  // Read once per mount: the title and today line need a stable "now".
  const [now] = useState(() => Date.now());
  const printing = usePrinting();
  const narrow = useIsMobile() && !printing;
  const labelCol = narrow ? LABEL_COL_WIDTH_NARROW : LABEL_COL_WIDTH;
  const nameLimit = narrow ? 12 : 24;
  const scroller = useRef<HTMLDivElement>(null);
  // Once the user scrolls the timeline, a layout change no longer pulls it back to today.
  const userScrolled = useRef(false);

  const positioned = useMemo<PositionedProject[]>(() => {
    return projects
      // A killed project's target will never come; one that launched before stays, as history.
      .filter((p) => Boolean(p.actualLaunchDate) || (Boolean(p.targetLaunchDate) && p.status !== 'killed'))
      .map((p) => {
        const launch = p.actualLaunchDate ?? p.targetLaunchDate!;
        const startMs = new Date(projectStart(p)).getTime();
        return {
          project: p,
          startMs,
          endMs: new Date(launch).getTime(),
          isLaunched: Boolean(p.actualLaunchDate),
          startLabel: DATE.format(startMs),
          // A launch date is a day on the user's calendar.
          launchLabel: formatDate(launch),
        };
      })
      .filter((p) => p.endMs > p.startMs);
  }, [projects]);

  const drawn = positioned.length > 0;
  const [boxWidth, setBoxWidth] = useState(0);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setBoxWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, [drawn]);

  // Layout depends on the projects and the room there is, not on scrolling.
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
    const roomIn = (width: number) => (width - labelCol - PADDING_X * 2) / quarters.length;
    const room = boxWidth === 0 ? QUARTER_WIDTH_MAX : Math.max(QUARTER_WIDTH_MIN, Math.floor(roomIn(boxWidth)));
    // Paper does not scroll: every quarter fits it, however narrow.
    const quarterWidth = Math.min(QUARTER_WIDTH_MAX, printing ? roomIn(PAPER_WIDTH) : room);
    const chartWidth = quarters.length * quarterWidth;
    const firstQuarterMs = quarters[0]!.getTime();
    // The last entry closes the range: time spans the gaps between quarter lines,
    // one fewer than the quarters. chartWidth keeps room for the closing label.
    const xForMs = (ms: number) =>
      ((ms - firstQuarterMs) / totalRangeMs) * (quarters.length - 1) * quarterWidth;

    const grouped: Record<ProjectLane, PositionedProject[]> = {
      incremental: [],
      adjacent: [],
      transformational: [],
      radical: [],
      'ai-adoption': [],
    };
    for (const p of positioned) grouped[projectLane(p.project)].push(p);

    type RowLayout =
      | { kind: 'group'; label: string; y: number }
      | { kind: 'project'; project: PositionedProject; y: number };
    const rows: RowLayout[] = [];
    let yCursor = HEADER_HEIGHT;
    for (const group of PROJECT_LANES) {
      const projectsInGroup = grouped[group];
      if (projectsInGroup.length === 0) continue;
      rows.push({ kind: 'group', label: PROJECT_LANE_LABELS[group], y: yCursor });
      yCursor += ROW_HEIGHT;
      for (const project of projectsInGroup) {
        rows.push({ kind: 'project', project, y: yCursor });
        yCursor += ROW_HEIGHT + ROW_GAP;
      }
      yCursor += ROW_GAP;
    }

    return {
      quarters,
      quarterWidth,
      xForMs,
      rows,
      svgHeight: yCursor + 8,
      timeWidth: chartWidth + PADDING_X * 2,
    };
  }, [positioned, boxWidth, labelCol, printing]);

  // Open on now: today's line a third of the way in, when the timeline is wider than its box.
  const todayInRange =
    layout !== null && now >= layout.quarters[0]!.getTime() && now <= layout.quarters[layout.quarters.length - 1]!.getTime();
  const todayX = layout === null ? 0 : layout.xForMs(now) + PADDING_X;
  useEffect(() => {
    const el = scroller.current;
    // The sticky label column covers the region's left edge: today goes a third into what is left.
    if (el && todayInRange && !userScrolled.current) el.scrollLeft = Math.max(0, todayX - (el.clientWidth - labelCol) / 3);
  }, [todayInRange, todayX, labelCol]);

  // Nothing to plot: the frame and its title say so, with no empty timeline or table.
  if (!layout) return <ChartFrame title="No Open or Launched Project Has a Launch Date">{null}</ChartFrame>;

  const { quarters, quarterWidth, xForMs, rows, svgHeight, timeWidth } = layout;
  // Quarters too narrow on paper for each to be named: every second one is, or every third.
  const nameEvery = Math.ceil(QUARTER_WIDTH_MIN / quarterWidth);
  const isNamed = (idx: number) => idx % nameEvery === 0 && (quarters.length - idx) * quarterWidth + PADDING_X >= QUARTER_WIDTH_MIN;

  // A projected launch whose date has passed leads the title; otherwise the next one does.
  const projected = positioned.filter((p) => !p.isLaunched);
  const late = projected.filter((p) => p.endMs < now);
  const next = projected.filter((p) => p.endMs >= now).sort((a, b) => a.endMs - b.endMs)[0];
  let title = `${positioned.length - projected.length} Launched, None Projected`;
  if (late.length === 1) title = `${late[0]!.project.name} Is Past Its Target Launch`;
  else if (late.length > 1) title = `${late.length} Projects Are Past Their Target Launch`;
  else if (next) title = `Next Launch: ${next.project.name}, ${quarterLabel(new Date(next.endMs))}`;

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
        rows: positioned.map((p) => {
          let status = 'Projected';
          if (p.isLaunched) status = 'Launched';
          else if (p.endMs < now) status = 'Past target';
          return [p.project.name, PROJECT_LANE_LABELS[projectLane(p.project)], p.startLabel, p.launchLabel, status];
        }),
      }}
    >
      {/* Focusable so keyboard users can scroll the timeline when it overflows on small screens. */}
      <div
        ref={scroller}
        onWheel={() => (userScrolled.current = true)}
        onTouchStart={() => (userScrolled.current = true)}
        onPointerDown={() => (userScrolled.current = true)}
        onKeyDown={() => (userScrolled.current = true)}
        className="overflow-x-auto rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring print:overflow-visible"
        tabIndex={0}
        role="region"
        aria-label="Product roadmap"
      >
        <div className="flex w-max items-start">
          {/* The names stick to the left edge while the quarters and bars scroll under them. */}
          <svg aria-hidden="true" width={labelCol} height={svgHeight} className="sticky left-0 z-10 shrink-0 bg-card text-xs">
            {rows.map((row, idx) =>
              row.kind === 'group' ? (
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
              ) : (
                <g key={`name-${row.project.project.id}`}>
                  <text x={PADDING_X + 12} y={row.y + ROW_HEIGHT / 2 + 4} fill="currentColor" className="fill-foreground">
                    {row.project.project.name.length > nameLimit ? (
                      <>
                        <title>{row.project.project.name}</title>
                        {row.project.project.name.slice(0, nameLimit - 2) + '…'}
                      </>
                    ) : (
                      row.project.project.name
                    )}
                  </text>
                </g>
              ),
            )}
          </svg>
          <svg
            role="img"
            aria-label={title}
            width={timeWidth}
            height={svgHeight}
            className="text-xs"
          >
            {/* Quarter header */}
            {quarters.map((q, idx) => {
              const x = idx * quarterWidth + PADDING_X;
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
                  {isNamed(idx) && (
                    <text x={x + 4} y={HEADER_HEIGHT - 8} fill="currentColor" className="fill-muted-foreground">
                      {quarterLabel(q)}
                    </text>
                  )}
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

            {/* Bars */}
            {rows.map((row) => {
              if (row.kind === 'group') return null;
              const { project, startMs, endMs, isLaunched, startLabel, launchLabel } = row.project;
              const xStart = xForMs(startMs) + PADDING_X;
              const xEnd = xForMs(endMs) + PADDING_X;
              const barWidth = Math.max(2, xEnd - xStart);
              // Outside the innovation-type ramp, an AI tool's bar stays gray.
              const color = isProductProject(project) ? INNOVATION_TYPE_COLOR[project.innovationType].fill : 'var(--viz-context)';

              return (
                <rect
                  key={`p-${project.id}`}
                  x={xStart}
                  y={row.y + 6}
                  width={barWidth}
                  height={ROW_HEIGHT - 12}
                  rx={4}
                  ry={4}
                  // A projected bar is a dashed outline in full color: a faded fill fell under 3:1.
                  fill={isLaunched ? color : 'var(--color-card)'}
                  stroke={color}
                  strokeWidth={isLaunched ? 0 : 2}
                  strokeDasharray={isLaunched ? undefined : '4 3'}
                >
                  <title>
                    {`${project.name}: ${startLabel} → ${launchLabel} (${isLaunched ? 'launched' : 'projected'})`}
                  </title>
                </rect>
              );
            })}
          </svg>
        </div>
      </div>
    </ChartFrame>
  );
}
