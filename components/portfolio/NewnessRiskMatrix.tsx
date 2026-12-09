'use client';

import { useState } from 'react';
import { useStore } from '@/store';
import { buildNewnessMatrixPoints, summarizeRiskDistribution } from '@/lib/newness-matrix';
import type { NewnessMatrixPoint } from '@/lib/newness-matrix';
import { isActiveProject } from '@/lib/project-lifecycle';
import type { RiskZone } from '@/types/newness-matrix';
import type { PrismProject, TechnologyNewness, MarketNewness } from '@/types/prism-project';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const TECH_ROWS: TechnologyNewness[] = ['new', 'familiar', 'base']; // top → bottom
const MARKET_COLS: MarketNewness[] = ['base', 'familiar', 'new']; // left → right

const TECH_LABELS: Record<TechnologyNewness, string> = {
  base: 'Base',
  familiar: 'Familiar',
  new: 'New',
};

const MARKET_LABELS: Record<MarketNewness, string> = {
  base: 'Base',
  familiar: 'Familiar',
  new: 'New',
};

const RISK_ZONE_CELL_MAP: Record<TechnologyNewness, Record<MarketNewness, RiskZone>> = {
  base:     { base: 'low',    familiar: 'low',    new: 'medium'    },
  familiar: { base: 'low',    familiar: 'medium', new: 'high'      },
  new:      { base: 'medium', familiar: 'high',   new: 'very-high' },
};

const RISK_ZONE_LABELS: Record<RiskZone, string> = {
  low: 'Low Risk',
  medium: 'Medium Risk',
  high: 'High Risk',
  'very-high': 'Very High Risk',
};

// Tailwind bg at 15% opacity via inline style, text colors for label
const RISK_ZONE_BG: Record<RiskZone, string> = {
  low: 'rgba(34,197,94,0.15)',
  medium: 'rgba(245,158,11,0.15)',
  high: 'rgba(249,115,22,0.15)',
  'very-high': 'rgba(239,68,68,0.15)',
};

const RISK_ZONE_BUBBLE_COLOR: Record<RiskZone, string> = {
  low: '#16a34a',
  medium: '#d97706',
  high: '#ea580c',
  'very-high': '#dc2626',
};

// Cell dimensions
const CELL_W = 120;
const CELL_H = 100;
const Y_LABEL_W = 70;
const X_LABEL_H = 32;
const MIN_R = 8;
const MAX_R = 24;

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

// Jitter overlapping bubbles within a cell so they don't fully overlap
function jitter(index: number, total: number, cellW: number, cellH: number): { dx: number; dy: number } {
  if (total === 1) return { dx: 0, dy: 0 };
  const angle = (index / total) * 2 * Math.PI;
  const spread = Math.min(cellW, cellH) * 0.22;
  return { dx: Math.cos(angle) * spread, dy: Math.sin(angle) * spread };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface NewnessRiskMatrixProps {
  projects?: PrismProject[];
}

export function NewnessRiskMatrix({ projects }: NewnessRiskMatrixProps) {
  const storeProjects = useStore(s => s.prismProjects);
  // Killed and completed projects no longer carry portfolio risk.
  const prismProjects = (projects ?? storeProjects).filter(isActiveProject);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);

  const allPoints = buildNewnessMatrixPoints(prismProjects);
  const distribution = summarizeRiskDistribution(prismProjects);

  // Empty state: fewer than 2 projects with both newness fields set
  const classified = prismProjects.filter(
    p => p.technologyNewness != null && p.marketNewness != null,
  );
  if (classified.length < 2) {
    return (
      <div className="flex items-center gap-2 rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-700 dark:border-blue-800 dark:bg-blue-950/30 dark:text-blue-300">
        <svg
          aria-hidden="true"
          className="h-4 w-4 shrink-0"
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path
            fillRule="evenodd"
            d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a.75.75 0 000 1.5h.253a.25.25 0 01.244.304l-.459 2.066A1.75 1.75 0 0010.747 15H11a.75.75 0 000-1.5h-.253a.25.25 0 01-.244-.304l.459-2.066A1.75 1.75 0 009.253 9H9z"
            clipRule="evenodd"
          />
        </svg>
        Set Technology Newness and Market Newness on projects to populate this view.
      </div>
    );
  }

  // Group points by cell key
  const cellMap = new Map<string, NewnessMatrixPoint[]>();
  for (const point of allPoints) {
    const key = `${point.technologyNewness}:${point.marketNewness}`;
    const existing = cellMap.get(key) ?? [];
    existing.push(point);
    cellMap.set(key, existing);
  }

  const svgW = Y_LABEL_W + CELL_W * 3;
  const svgH = CELL_H * 3 + X_LABEL_H;

  const hoveredPoint = hoveredId ? allPoints.find(p => p.projectId === hoveredId) : null;

  return (
    <div className="relative">
      {/* Distribution summary */}
      <div className="mb-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
        {(['low', 'medium', 'high', 'very-high'] as RiskZone[]).map(zone => (
          <span key={zone} className="flex items-center gap-1">
            <span
              className="inline-block h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: RISK_ZONE_BUBBLE_COLOR[zone] }}
              aria-hidden="true"
            />
            {RISK_ZONE_LABELS[zone]}: {distribution[zone]}
          </span>
        ))}
        {distribution.unclassified > 0 && (
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-gray-400" aria-hidden="true" />
            Unclassified: {distribution.unclassified}
          </span>
        )}
      </div>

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
            aria-label="Newness Risk Matrix: 3x3 grid showing project risk zones by technology and market newness"
            width={svgW}
            height={svgH}
            className="overflow-visible"
            onMouseLeave={() => { setHoveredId(null); setTooltipPos(null); }}
          >
            {/* Grid cells */}
            {TECH_ROWS.map((tech, rowIdx) =>
              MARKET_COLS.map((market, colIdx) => {
                const zone = RISK_ZONE_CELL_MAP[tech][market];
                const x = Y_LABEL_W + colIdx * CELL_W;
                const y = rowIdx * CELL_H;
                const cellPoints = cellMap.get(`${tech}:${market}`) ?? [];

                return (
                  <g key={`${tech}:${market}`}>
                    {/* Cell background */}
                    <rect
                      x={x}
                      y={y}
                      width={CELL_W}
                      height={CELL_H}
                      fill={RISK_ZONE_BG[zone]}
                      stroke="hsl(var(--border))"
                      strokeWidth={1}
                    />
                    {/* Cell label */}
                    <text
                      x={x + CELL_W / 2}
                      y={y + CELL_H / 2}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={10}
                      fill="hsl(var(--muted-foreground))"
                      opacity={0.7}
                      aria-hidden="true"
                    >
                      {RISK_ZONE_LABELS[zone]}
                    </text>

                    {/* Project bubbles */}
                    {cellPoints.map((point, idx) => {
                      const r = getRadius(point.resourcesRemaining, allPoints);
                      const { dx, dy } = jitter(idx, cellPoints.length, CELL_W, CELL_H);
                      const cx = x + CELL_W / 2 + dx;
                      const cy = y + CELL_H / 2 + dy;
                      const isHovered = hoveredId === point.projectId;

                      return (
                        <circle
                          key={point.projectId}
                          cx={cx}
                          cy={cy}
                          r={r}
                          fill={isHovered ? RISK_ZONE_BUBBLE_COLOR[point.riskZone] : '#9ca3af'}
                          stroke={isHovered ? RISK_ZONE_BUBBLE_COLOR[point.riskZone] : '#6b7280'}
                          strokeWidth={1.5}
                          opacity={isHovered ? 0.9 : 0.6}
                          style={{ cursor: 'pointer', transition: 'fill 0.15s, opacity 0.15s' }}
                          role="img"
                          aria-label={`${point.projectName}: ${point.label}`}
                          onMouseEnter={(e) => {
                            setHoveredId(point.projectId);
                            const svg = (e.currentTarget as SVGCircleElement).ownerSVGElement;
                            if (svg) {
                              const rect = svg.getBoundingClientRect();
                              setTooltipPos({
                                x: e.clientX - rect.left,
                                y: e.clientY - rect.top - 8,
                              });
                            }
                          }}
                          onMouseMove={(e) => {
                            const svg = (e.currentTarget as SVGCircleElement).ownerSVGElement;
                            if (svg) {
                              const rect = svg.getBoundingClientRect();
                              setTooltipPos({
                                x: e.clientX - rect.left,
                                y: e.clientY - rect.top - 8,
                              });
                            }
                          }}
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
                x={Y_LABEL_W - 6}
                y={rowIdx * CELL_H + CELL_H / 2}
                textAnchor="end"
                dominantBaseline="middle"
                fontSize={11}
                fill="hsl(var(--muted-foreground))"
                aria-hidden="true"
              >
                {TECH_LABELS[tech]}
              </text>
            ))}

            {/* X-axis tick labels (market newness) */}
            {MARKET_COLS.map((market, colIdx) => (
              <text
                key={market}
                x={Y_LABEL_W + colIdx * CELL_W + CELL_W / 2}
                y={CELL_H * 3 + X_LABEL_H / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={11}
                fill="hsl(var(--muted-foreground))"
                aria-hidden="true"
              >
                {MARKET_LABELS[market]}
              </text>
            ))}
          </svg>

          {/* Tooltip — rendered outside SVG for proper styling */}
          {hoveredPoint && tooltipPos && (
            <div
              className="pointer-events-none absolute z-10 rounded border bg-popover px-2 py-1 text-xs text-popover-foreground shadow"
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
        style={{ paddingLeft: Y_LABEL_W + 16 }}
        aria-hidden="true"
      >
        Market Newness
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Bubble size: resources remaining</p>
    </div>
  );
}
