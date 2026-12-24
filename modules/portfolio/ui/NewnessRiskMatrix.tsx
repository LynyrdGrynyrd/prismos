'use client';

import { Fragment, useState } from 'react';
import Link from 'next/link';
import { useIsMobile } from '@/shared/hooks/use-mobile';
import { buildNewnessMatrixPoints, classifyProjectRisk, summarizeRiskDistribution } from '@/modules/portfolio/model/newness-matrix';
import type { NewnessMatrixPoint } from '@/modules/portfolio/model/newness-matrix';
import { isActiveProject, isProductProject, NEWNESS_LABELS } from '@/modules/projects/model';
import { editHref } from '@/modules/projects/ui/edit-link';
import { activeAiAdoptionCount, aiAdoptionNote } from '@/modules/projects/ui/product-scope';
import { formatResources } from '@/shared/lib/format-utils';
import { ChartFrame } from '@/shared/components/ChartFrame';
import type { RiskZone } from '@/modules/portfolio/model/newness-matrix-schema';
import type { PrismProject, TechnologyNewness, MarketNewness } from '@/modules/projects/model';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const TECH_ROWS: TechnologyNewness[] = ['new', 'familiar', 'base']; // top → bottom
const MARKET_COLS: MarketNewness[] = ['base', 'familiar', 'new']; // left → right

// Risk is ordered, so the cells take one ramp: a tint of the text color that
// deepens with risk. Status colors stay reserved for status.
const RISK_ZONE_SHADE: Record<RiskZone, number> = {
  low: 0,
  medium: 0.04,
  high: 0.08,
  'very-high': 0.13,
};

/** The zones the title counts; only their bubbles leave gray. */
const HIGH_RISK: ReadonlySet<RiskZone> = new Set(['high', 'very-high']);

// Cell dimensions
const CELL_W = 120;
const CELL_H = 100;
const Y_LABEL_W = 70;
/** On a phone the columns and the tick-label column narrow so all three market columns fit (A-27). */
const CELL_W_NARROW = 78;
const Y_LABEL_W_NARROW = 46;
/** The rotated Y title (16px) and its gap (8px), left of the tick labels. */
const Y_TITLE_W = 24;
const X_LABEL_H = 32;
const MIN_R = 8;
const MAX_R = 24;
/** Each cell's zone label sits in this top band; bubbles stay below it. */
const LABEL_H = 18;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// Bubble area is proportional to resources remaining, so the radius follows the
// square root. MIN_R keeps the smallest bubbles visible and clickable.
function getRadius(resourcesRemaining: number, allPoints: NewnessMatrixPoint[]): number {
  const max = Math.max(0, ...allPoints.map(p => p.resourcesRemaining));
  if (max === 0) return MIN_R;
  return Math.max(MIN_R, MAX_R * Math.sqrt(Math.max(0, resourcesRemaining) / max));
}

// Spread a crowded cell's bubbles on an ellipse, flat side up: two sit side by
// side, three make a triangle, four a square.
function jitter(index: number, total: number, cellW: number, cellH: number): { dx: number; dy: number } {
  if (total === 1) return { dx: 0, dy: 0 };
  const angle = ((index + 0.5) / total - 0.25) * 2 * Math.PI;
  return { dx: Math.cos(angle) * cellW * 0.25, dy: Math.sin(angle) * cellH * 0.25 };
}

/** How many unrated projects the note names; rating one brings the next. */
const UNRATED_NAMED = 5;

/** The projects left off for want of a rating, each a link to the field that takes it. */
function UnratedProjects({ projects }: { projects: PrismProject[] }) {
  const named = projects.slice(0, UNRATED_NAMED);
  const more = projects.length - named.length;
  return (
    <>
      {`${projects.length} active ${projects.length === 1 ? 'project' : 'projects'} without both newness ratings ${projects.length === 1 ? 'is' : 'are'} not plotted. Rate `}
      {named.map((project, i) => (
        <Fragment key={project.id}>
          {i > 0 && ', '}
          <Link
            href={editHref(project.id, project.technologyNewness === undefined ? 'technology-newness' : 'market-newness')}
            className="underline underline-offset-2 hover:text-foreground"
          >
            {project.name}
          </Link>
        </Fragment>
      ))}
      {more > 0 && ` and ${more} more`}.
    </>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface NewnessRiskMatrixProps {
  projects: PrismProject[];
}

export function NewnessRiskMatrix({ projects }: NewnessRiskMatrixProps) {
  // Killed and completed projects no longer carry portfolio risk; an AI tool carries no product newness.
  const prismProjects = projects.filter(p => isActiveProject(p) && isProductProject(p));
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);
  const narrow = useIsMobile();
  const cellW = narrow ? CELL_W_NARROW : CELL_W;
  const yLabelW = narrow ? Y_LABEL_W_NARROW : Y_LABEL_W;

  const allPoints = buildNewnessMatrixPoints(prismProjects);
  const distribution = summarizeRiskDistribution(prismProjects);

  // Empty state: fewer than 2 projects with both newness fields set
  const rated = (p: PrismProject) => p.technologyNewness !== undefined && p.marketNewness !== undefined;
  const classified = prismProjects.filter(rated);
  const unrated = prismProjects.filter((p) => !rated(p));
  const aiNote = aiAdoptionNote(activeAiAdoptionCount(projects));
  const notes =
    unrated.length > 0 || aiNote ? (
      <>
        {unrated.length > 0 && <UnratedProjects projects={unrated} />}
        {unrated.length > 0 && aiNote && ' '}
        {aiNote}
      </>
    ) : undefined;

  // Too few to map: the frame and its title say so, with no empty grid or table (A-28).
  if (classified.length < 2) {
    const title =
      classified.length === 0 ? 'No Project Has Both Newness Ratings' : 'Only 1 Project Has Both Newness Ratings';
    return <ChartFrame title={title} notes={notes}>{null}</ChartFrame>;
  }

  // Group points by cell key
  const cellMap = new Map<string, NewnessMatrixPoint[]>();
  for (const point of allPoints) {
    const key = `${point.technologyNewness}:${point.marketNewness}`;
    const existing = cellMap.get(key) ?? [];
    existing.push(point);
    cellMap.set(key, existing);
  }

  const svgW = yLabelW + cellW * 3;
  const svgH = CELL_H * 3 + X_LABEL_H;

  const hoveredPoint = hoveredId ? allPoints.find(p => p.projectId === hoveredId) : null;

  const highRisk = distribution.high + distribution['very-high'];
  const title =
    highRisk === 0
      ? 'No Project Sits in a High-Risk Zone'
      : `${highRisk} of ${allPoints.length} Projects ${highRisk === 1 ? 'Sits in a High-Risk Zone' : 'Sit in High-Risk Zones'}`;
  const unit = new Map(prismProjects.map(p => [p.id, p.financials.resourcesRemainingUnit]));

  return (
    <ChartFrame
      title={title}
      subtitle="Bubble area: resources remaining"
      notes={notes}
      table={{
        columns: [
          { label: 'Project' },
          { label: 'Technology' },
          { label: 'Market' },
          { label: 'Risk zone' },
          { label: 'Resources remaining', numeric: true },
        ],
        rows: allPoints.map(p => [
          p.projectName,
          NEWNESS_LABELS[p.technologyNewness],
          NEWNESS_LABELS[p.marketNewness],
          p.label,
          formatResources(p.resourcesRemaining, unit.get(p.projectId) ?? 'dollars'),
        ]),
      }}
    >
      {/* Focusable so keyboard users can scroll the matrix when it overflows on small screens. */}
      <div
        className="overflow-x-auto rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        tabIndex={0}
        role="region"
        aria-label="Newness risk matrix"
      >
        <div className="flex items-start gap-2">
          {/* Y-axis title — rotated */}
          <div
            className="flex shrink-0 items-center justify-center text-xs font-medium text-muted-foreground"
            style={{ width: 16, height: CELL_H * 3, writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
            aria-hidden="true"
          >
            Technology Newness
          </div>
  
          <div className="relative">
            <svg
              role="img"
              aria-label={title}
              width={svgW}
              height={svgH}
              className="overflow-visible"
              onMouseLeave={() => { setHoveredId(null); setTooltipPos(null); }}
            >
              {/* Grid cells */}
              {TECH_ROWS.map((tech, rowIdx) =>
                MARKET_COLS.map((market, colIdx) => {
                  // The model's matrix has a cell for every pair of ratings.
                  const cell = classifyProjectRisk(tech, market)!;
                  const x = yLabelW + colIdx * cellW;
                  const y = rowIdx * CELL_H;
                  const cellPoints = cellMap.get(`${tech}:${market}`) ?? [];
  
                  return (
                    <g key={`${tech}:${market}`}>
                      {/* Cell background */}
                      <rect
                        x={x}
                        y={y}
                        width={cellW}
                        height={CELL_H}
                        fill="var(--color-foreground)"
                        fillOpacity={RISK_ZONE_SHADE[cell.riskZone]}
                        stroke="hsl(var(--border))"
                        strokeWidth={1}
                      />
                      {/* Cell label, in the corner so bubbles don't cover it */}
                      <text
                        x={x + 6}
                        y={y + 14}
                        fontSize={10}
                        fill="hsl(var(--muted-foreground))"
                        aria-hidden="true"
                      >
                        {cell.label}
                      </text>
  
                      {/* Project bubbles */}
                      {cellPoints.map((point, idx) => {
                        const r = getRadius(point.resourcesRemaining, allPoints);
                        const { dx, dy } = jitter(idx, cellPoints.length, cellW, CELL_H - LABEL_H);
                        // Inside the cell and below its label (MAX_R fits both ways).
                        const cx = Math.min(Math.max(x + cellW / 2 + dx, x + r), x + cellW - r);
                        const cy = Math.min(
                          Math.max(y + LABEL_H + (CELL_H - LABEL_H) / 2 + dy, y + LABEL_H + r),
                          y + CELL_H - r,
                        );
                        const isHovered = hoveredId === point.projectId;
  
                        return (
                          <circle
                            key={point.projectId}
                            cx={cx}
                            cy={cy}
                            r={r}
                            fill={HIGH_RISK.has(point.riskZone) ? 'var(--viz-emphasis)' : 'var(--viz-context)'}
                            stroke={isHovered ? 'var(--color-foreground)' : 'var(--color-card)'}
                            strokeWidth={2}
                            style={{ cursor: 'pointer' }}
                            role="img"
                            aria-label={`${point.projectName}: ${point.label}`}
                            onMouseEnter={(e) => {
                              setHoveredId(point.projectId);
                              setTooltipPos({ x: e.clientX, y: e.clientY - 8 });
                            }}
                            onMouseMove={(e) => setTooltipPos({ x: e.clientX, y: e.clientY - 8 })}
                            onMouseLeave={() => { setHoveredId(null); setTooltipPos(null); }}
                          />
                        );
                      })}
                    </g>
                  );
                })
              )}
  
              {/* Y-axis tick labels (tech newness) */}
              {TECH_ROWS.map((tech, rowIdx) => (
                <text
                  key={tech}
                  x={yLabelW - 6}
                  y={rowIdx * CELL_H + CELL_H / 2}
                  textAnchor="end"
                  dominantBaseline="middle"
                  fontSize={11}
                  fill="hsl(var(--muted-foreground))"
                  aria-hidden="true"
                >
                  {NEWNESS_LABELS[tech]}
                </text>
              ))}
  
              {/* X-axis tick labels (market newness) */}
              {MARKET_COLS.map((market, colIdx) => (
                <text
                  key={market}
                  x={yLabelW + colIdx * cellW + cellW / 2}
                  y={CELL_H * 3 + X_LABEL_H / 2}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={11}
                  fill="hsl(var(--muted-foreground))"
                  aria-hidden="true"
                >
                  {NEWNESS_LABELS[market]}
                </text>
              ))}
            </svg>
  
            {/* Tooltip in viewport coordinates, so the scroll region does not clip it. */}
            {hoveredPoint && tooltipPos && (
              <div
                className="pointer-events-none fixed z-10 rounded border bg-popover px-2 py-1 text-xs text-popover-foreground shadow"
                style={{ left: tooltipPos.x + 12, top: tooltipPos.y - 28 }}
                aria-hidden="true"
              >
                <span className="font-medium">{hoveredPoint.projectName}</span>
                <span className="ml-1 text-muted-foreground">&mdash; {hoveredPoint.label}</span>
              </div>
            )}
          </div>
        </div>
  
        {/* X-axis title */}
        <div
          className="mt-1 text-center text-xs font-medium text-muted-foreground"
          // Under the grid: past the rotated Y title and its gap, then the tick labels.
          style={{ marginLeft: Y_TITLE_W + yLabelW, width: cellW * 3 }}
          aria-hidden="true"
        >
          Market Newness
        </div>
      </div>
    </ChartFrame>
  );
}
