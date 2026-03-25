'use client';

import { memo, useState, type ReactNode } from 'react';
import {
  Radar,
  RadarChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  ResponsiveContainer,
} from 'recharts';
import { ChevronDown } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { PRISM_CRITERIA } from '@/types/prism-criteria';
import type { PrismCalculations } from '@/types/prism-evaluation';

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
 * Amber fill at 20% opacity. Domain [0, 10].
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4).
 */
export const PrismRadarChart = memo(function PrismRadarChart({
  calculations,
  collapsible = true,
}: PrismRadarChartProps) {
  const radarData = PRISM_CRITERIA.map((c) => ({
    criterion: SHORT_LABELS[c.id] ?? c.id,
    score: calculations.mainScores[c.id] ?? 0,
    fullMark: 10,
  }));

  const chart = (
    <div className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={radarData} outerRadius="70%">
          <PolarGrid stroke="currentColor" className="text-border" />
          <PolarAngleAxis
            dataKey="criterion"
            tick={{ fontSize: 11, fill: 'currentColor' }}
            className="text-muted-foreground"
          />
          <PolarRadiusAxis domain={[0, 10]} tick={{ fontSize: 10 }} />
          <Radar
            dataKey="score"
            stroke="#f59e0b"
            fill="#f59e0b"
            fillOpacity={0.2}
            strokeWidth={2}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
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

  return (
    <Card>
      <CardHeader className="cursor-pointer p-4" onClick={() => setIsOpen((v) => !v)}>
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold">Criteria Radar</CardTitle>
          <ChevronDown
            className={cn('h-4 w-4 transition-transform', isOpen && 'rotate-180')}
            aria-hidden="true"
          />
        </div>
      </CardHeader>
      {isOpen ? <CardContent className="pt-0">{children}</CardContent> : null}
    </Card>
  );
}
