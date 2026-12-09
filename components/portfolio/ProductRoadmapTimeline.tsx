'use client';

import { useMemo } from 'react';
import { useStore } from '@/store';
import type { InnovationType, PrismProject } from '@/types/prism-project';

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
const PADDING_X = 8;

const INNOVATION_GROUPS: InnovationType[] = ['incremental', 'adjacent', 'transformational', 'radical'];
const INNOVATION_LABELS: Record<InnovationType, string> = {
  incremental: 'Incremental',
  adjacent: 'Adjacent',
  transformational: 'Transformational',
  radical: 'Radical',
};
const INNOVATION_BAR_COLOR: Record<InnovationType, string> = {
  incremental: '#1e3a5f',
  adjacent: '#f59e0b',
  transformational: '#059669',
  radical: '#a21caf',
};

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
    const xForMs = (ms: number) => ((ms - firstQuarterMs) / totalRangeMs) * chartWidth;

    const grouped: Record<InnovationType, PositionedProject[]> = {
      incremental: [],
      adjacent: [],
      transformational: [],
      radical: [],
    };
    for (const p of positioned) grouped[p.project.innovationType].push(p);

    type RowLayout =
      | { kind: 'group'; label: string; y: number }
      | { kind: 'project'; project: PositionedProject; y: number };
    const rows: RowLayout[] = [];
    let yCursor = HEADER_HEIGHT;
    for (const group of INNOVATION_GROUPS) {
      const projectsInGroup = grouped[group];
      if (projectsInGroup.length === 0) continue;
      rows.push({ kind: 'group', label: INNOVATION_LABELS[group], y: yCursor });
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
      totalWidth: LABEL_COL_WIDTH + chartWidth + PADDING_X * 2,
    };
  }, [positioned, quarterWidth]);

  if (!layout) {
    return (
      <div className="rounded-md border border-dashed bg-muted/30 p-6 text-center">
        <p className="text-sm text-muted-foreground">
          Set a Target Launch Date on at least one project to populate the roadmap.
        </p>
      </div>
    );
  }

  const { quarters, chartWidth, xForMs, rows, svgHeight, totalWidth } = layout;

  return (
    // Focusable so keyboard users can scroll the timeline when it overflows on small screens.
    <div
      className="overflow-x-auto rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
          const x = LABEL_COL_WIDTH + idx * quarterWidth + PADDING_X;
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
          const xStart = LABEL_COL_WIDTH + xForMs(startMs) + PADDING_X;
          const xEnd = LABEL_COL_WIDTH + xForMs(endMs) + PADDING_X;
          const barWidth = Math.max(2, xEnd - xStart);
          const color = INNOVATION_BAR_COLOR[project.innovationType];

          return (
            <g key={`p-${project.id}`}>
              <text
                x={PADDING_X + 12}
                y={row.y + ROW_HEIGHT / 2 + 4}
                fill="currentColor"
                className="fill-foreground"
              >
                {project.name.length > 24 ? project.name.slice(0, 22) + '…' : project.name}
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

      {/* Color+letter legend (CLAUDE.md: never encode status with color alone). */}
      <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
        <span className="font-medium uppercase tracking-wide">Innovation type:</span>
        {INNOVATION_GROUPS.map((group) => (
          <span key={group} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden
              className="inline-flex h-3.5 w-3.5 items-center justify-center rounded text-[9px] font-bold text-white"
              style={{ backgroundColor: INNOVATION_BAR_COLOR[group] }}
            >
              {INNOVATION_LABELS[group][0]}
            </span>
            {INNOVATION_LABELS[group]}
          </span>
        ))}
      </div>

      <p className="mt-1 text-[11px] text-muted-foreground">
        Solid bars = launched (actualLaunchDate). Dashed bars = projected (targetLaunchDate). Grouped
        on Y axis by innovation type since `strategicArena` is not yet on the schema.
      </p>
    </div>
  );
}
