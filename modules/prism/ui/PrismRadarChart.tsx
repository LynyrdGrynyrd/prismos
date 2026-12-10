'use client';

import { memo, useId, useState, type ReactNode } from 'react';
import {
  Radar,
  RadarChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  ResponsiveContainer,
} from 'recharts';
import { ChevronDown } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { ChartFrame } from '@/shared/components/ChartFrame';
import { cn } from '@/shared/lib/utils';
import { PRISM_CRITERIA } from '@/modules/prism/model/prism-criteria';
import { isPrismComplete } from '@/modules/projects/model';
import type { PrismCalculations } from '@/modules/projects/model';

// ---------------------------------------------------------------------------
// Short labels for radar axes
// ---------------------------------------------------------------------------

const SHORT_LABELS: Record<string, string> = {
  PA: 'Prod. Adv.',
  MA: 'Market',
  LMS: 'Mkt Str.',
  LTS: 'Tech Str.',
  CNL: 'Need',
  TF: 'Feasibility',
  EF: 'Environ.',
};

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface PrismRadarChartProps {
  calculations: PrismCalculations;
  /** Whether to render inside a collapsible panel. Default true. */
  collapsible?: boolean;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * 7-axis PRISM radar chart — supplemental visualization.
 * Placed in a collapsible panel per spec (NOT the primary view).
 * Domain [0, 10]. The title states the lowest and highest criterion scores.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4).
 */
export const PrismRadarChart = memo(function PrismRadarChart({
  calculations,
  collapsible = true,
}: PrismRadarChartProps) {
  const rows = PRISM_CRITERIA.map((c) => ({
    name: c.name,
    criterion: SHORT_LABELS[c.id] ?? c.id,
    score: calculations.mainScores[c.id] ?? 0,
  }));
  // Compare and print at the precision shown, so the title matches the table.
  const shown = rows.map((r) => r.score.toFixed(1));
  const values = shown.map(Number);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  // Name the criterion at an end only when it holds that score alone; ties would run long.
  const at = (v: number) => {
    const holders = rows.filter((_, i) => values[i] === v);
    return holders.length === 1 ? `${v.toFixed(1)} (${holders[0]?.name})` : v.toFixed(1);
  };
  const title = lo === hi ? `Every Criterion Scores ${hi.toFixed(1)}` : `Scores Range From ${at(lo)} to ${at(hi)}`;

  const chart = isPrismComplete(calculations) ? (
    <ChartFrame
      title={title}
      subtitle="Criterion score, 0 to 10"
      table={{
        columns: [{ label: 'Criterion' }, { label: 'Score', numeric: true }],
        rows: rows.map((r, i) => [r.name, shown[i] ?? '']),
      }}
    >
      <ResponsiveContainer width="100%" height={300}>
        {/* Side margins keep the axis names inside the frame on a phone. */}
        <RadarChart data={rows} outerRadius="70%" margin={{ top: 8, right: 40, bottom: 8, left: 40 }} aria-label={title}>
          <PolarGrid stroke="var(--viz-grid)" />
          <PolarAngleAxis dataKey="criterion" tick={{ fontSize: 11, fill: 'var(--color-foreground)' }} />
          <PolarRadiusAxis
            domain={[0, 10]}
            tickCount={3}
            axisLine={false}
            tick={{ fontSize: 10, fill: 'var(--color-muted-foreground)' }}
          />
          <Radar
            dataKey="score"
            stroke="var(--viz-emphasis)"
            fill="var(--viz-emphasis)"
            fillOpacity={0.15}
            strokeWidth={2}
            isAnimationActive={false}
          />
        </RadarChart>
      </ResponsiveContainer>
    </ChartFrame>
  ) : (
    <ChartFrame title={`${calculations.scoredCriteria} of 7 Criteria Scored`}>{null}</ChartFrame>
  );

  if (!collapsible) {
    return chart;
  }

  return <CollapsibleRadarPanel>{chart}</CollapsibleRadarPanel>;
});

// ---------------------------------------------------------------------------
// CollapsibleRadarPanel
// ---------------------------------------------------------------------------

function CollapsibleRadarPanel({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const contentId = useId();

  return (
    <Card>
      <CardHeader className="p-0">
        <h2>
          <button
            type="button"
            aria-expanded={isOpen}
            aria-controls={contentId}
            onClick={() => setIsOpen((v) => !v)}
            className="flex w-full items-center justify-between rounded-xl p-4 text-left text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Criteria Radar
            <ChevronDown
              className={cn('h-4 w-4 transition-transform', isOpen && 'rotate-180')}
              aria-hidden="true"
            />
          </button>
        </h2>
      </CardHeader>
      {isOpen ? (
        <CardContent id={contentId} className="pt-0">
          {children}
        </CardContent>
      ) : null}
    </Card>
  );
}
