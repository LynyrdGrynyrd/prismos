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

  if (positioned.length === 0) {
    return (
      <div className="rounded-md border border-dashed bg-muted/30 p-6 text-center">
        <p className="text-sm text-muted-foreground">
          Set a Target Launch Date on at least one project to populate the roadmap.
        </p>
      </div>
    );
  }

  const minMs = Math.min(...positioned.map((p) => p.startMs));
  const maxMs = Math.max(...positioned.map((p) => p.endMs));
  const startQuarter = quarterStart(new Date(minMs));
  const endQuarter = quarterStart(new Date(maxMs));

  const quarters: Date[] = [];
  for (let q = new Date(startQuarter); q <= endQuarter; q = nextQuarter(q)) {
    quarters.push(new Date(q));
  }
  // Pad one extra quarter for visual room
  quarters.push(nextQuarter(quarters[quarters.length - 1]!));

  const totalRangeMs = quarters[quarters.length - 1]!.getTime() - quarters[0]!.getTime();
  const chartWidth = quarters.length * quarterWidth;

  const xForMs = (ms: number) =>
    ((ms - quarters[0]!.getTime()) / totalRangeMs) * chartWidth;

  const grouped: Record<InnovationType, PositionedProject[]> = {
    incremental: [],
    adjacent: [],
    transformational: [],
    radical: [],
  };
  for (const p of positioned) grouped[p.project.innovationType].push(p);

  let yCursor = HEADER_HEIGHT;
  type RowLayout =
    | { kind: 'group'; label: string; y: number }
    | { kind: 'project'; project: PositionedProject; y: number };
  const rows: RowLayout[] = [];
  for (const group of INNOVATION_GROUPS) {
    const projects = grouped[group];
    if (projects.length === 0) continue;
    rows.push({ kind: 'group', label: INNOVATION_LABELS[group], y: yCursor });
    yCursor += ROW_HEIGHT;
    for (const project of projects) {
      rows.push({ kind: 'project', project, y: yCursor });
      yCursor += ROW_HEIGHT + ROW_GAP;
    }
    yCursor += ROW_GAP;
  }

  const svgHeight = yCursor + 8;
  const totalWidth = LABEL_COL_WIDTH + chartWidth + PADDING_X * 2;

  return (
    <div className="overflow-x-auto">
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
      <p className="mt-2 text-[11px] text-muted-foreground">
        Solid bars = launched (actualLaunchDate). Dashed bars = projected (targetLaunchDate). Color =
        innovation type. Grouped on Y axis since strategicArena is not yet on the schema.
      </p>
    </div>
  );
}
