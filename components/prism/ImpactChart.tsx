'use client';

import { memo, useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  ReferenceLine,
  Tooltip,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { calculateImpact } from '@/lib/prism-calculator';
import { PRISM_CRITERIA } from '@/types/prism-criteria';
import type { PrismCalculations } from '@/types/prism-evaluation';

// ---------------------------------------------------------------------------
// Colors per spec: navy = strength (positive), rose = weakness (negative)
// ---------------------------------------------------------------------------

const STRENGTH_COLOR = '#1e3a5f'; // navy-800
const WEAKNESS_COLOR = '#e11d48'; // warm-rose-600

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface ImpactChartProps {
  calculations: PrismCalculations;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Strengths/weaknesses diverging bar chart — Cooper's Figure 2 concept.
 *
 * Uses calculateImpact() from prism-calculator.ts.
 * Positive impact = strength (navy, right). Negative = weakness (rose, left).
 * Sorted by impact magnitude for easy reading.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4). Figure 2.
 */
export const ImpactChart = memo(function ImpactChart({ calculations }: ImpactChartProps) {
  const data = useMemo(() => {
    return PRISM_CRITERIA.map((c) => {
      const criterionScore = calculations.mainScores[c.id] ?? 0;
      const impact = calculateImpact(criterionScore, c.weight);
      return {
        name: c.name,
        id: c.id,
        impact: Number(impact.toFixed(2)),
        score: criterionScore,
      };
    }).sort((a, b) => b.impact - a.impact);
  }, [calculations.mainScores]);

  return (
    <Card>
      <CardHeader className="p-4">
        <CardTitle className="text-sm font-semibold">Strengths & Weaknesses</CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ left: 20, right: 20, top: 5, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis
                type="category"
                dataKey="name"
                width={130}
                tick={{ fontSize: 11 }}
              />
              <Tooltip
                formatter={(value: unknown) => {
                  const num = Number(value);
                  return [`Impact: ${num.toFixed(2)}`, ''];
                }}
              />
              <ReferenceLine x={0} stroke="currentColor" className="text-border" />
              <Bar dataKey="impact" radius={[0, 4, 4, 0]}>
                {data.map((entry) => (
                  <Cell
                    key={entry.id}
                    fill={entry.impact >= 0 ? STRENGTH_COLOR : WEAKNESS_COLOR}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-[10px] text-muted-foreground">
          Impact = (criterion score - 5) x criterion weight. Positive = strength, negative = weakness.
        </p>
      </CardContent>
    </Card>
  );
});
