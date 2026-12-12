'use client';

import { memo, useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Cell,
  LabelList,
  ResponsiveContainer,
  ReferenceLine,
  Rectangle,
  Tooltip,
  type BarShapeProps,
} from 'recharts';
import { Card, CardContent } from '@/shared/ui/card';
import { ChartFrame } from '@/shared/components/ChartFrame';
import { rankCriteriaByImpact } from '@/modules/prism/model/prism-calculator';
import { isPrismComplete } from '@/modules/projects/model';
import type { PrismCalculations } from '@/modules/projects/model';
import { SectionHeader } from '@/shared/components/SectionHeader';

const AND = new Intl.ListFormat('en', { type: 'conjunction' });
const SIGNED = new Intl.NumberFormat('en-US', {
  signDisplay: 'exceptZero',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const formatImpact = (value: unknown) => SIGNED.format(Number(value));
// A custom shape keeps zero-width bars in the series, so a neutral criterion still
// gets its "0.0" label; Recharts drops a zero bar and its label otherwise.
const impactBar = (props: BarShapeProps) => <Rectangle {...props} />;

/** "Biggest Strength: A", "Biggest Strengths: A and B" or the `none` text. */
function naming(names: string[], label: string, none: string): string {
  if (names.length === 0) return none;
  return `${label}${names.length > 1 ? 's' : ''}: ${AND.format(names)}`;
}

export interface ImpactChartProps {
  calculations: PrismCalculations;
}

/**
 * Strengths/weaknesses diverging bar chart — Cooper's Figure 2 concept.
 *
 * Impact = (criterion score − 5) × weight, from rankCriteriaByImpact(). Bars right of
 * zero raise the PRISM score, bars left of it lower it. Sorted by impact. The
 * title names the biggest strength and weakness; only those bars carry color.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4). Figure 2.
 */
export const ImpactChart = memo(function ImpactChart({ calculations }: ImpactChartProps) {
  const { data, title, domain } = useMemo(() => {
    const ranked = rankCriteriaByImpact(calculations.mainScores);
    const rows = ranked.rows;
    const strengths = ranked.strengths.map((r) => r.name);
    const weaknesses = ranked.weaknesses.map((r) => r.name);
    const top = rows[0]?.impact ?? 0;
    const bottom = rows.at(-1)?.impact ?? 0;
    const named = new Set([...strengths, ...weaknesses]);

    // Room past the longest bar on each side for its value label.
    const lo = Math.min(0, bottom);
    const hi = Math.max(0, top);
    const pad = (hi - lo || 1) * 0.18;

    return {
      data: rows.map((r) => ({
        ...r,
        fill: named.has(r.name) ? 'var(--viz-emphasis)' : 'var(--viz-context)',
      })),
      title:
        named.size === 0
          ? 'Every Criterion Is Neutral at 5'
          : `${naming(strengths, 'Biggest Strength', 'No Strengths')}; ${naming(weaknesses, 'Biggest Weakness', 'No Weaknesses')}`,
      domain: [lo - (lo < 0 ? pad : 0), hi + (hi > 0 ? pad : 0)] as [number, number],
    };
  }, [calculations.mainScores]);

  if (!isPrismComplete(calculations)) {
    return (
      <Card>
        <CardContent className="flex flex-col gap-3 p-4">
          <SectionHeader title="Strengths & Weaknesses" className="mb-0" />
          <ChartFrame title={`${calculations.scoredCriteria} of 7 Criteria Scored`}>{null}</ChartFrame>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-3 p-4">
        <SectionHeader title="Strengths & Weaknesses" className="mb-0" />
        <ChartFrame
          title={title}
          subtitle="Impact on the PRISM score, by criterion"
          notes="Impact = (criterion score − 5) × criterion weight (PrismOS convention)."
          table={{
            columns: [
              { label: 'Criterion' },
              { label: 'Score', numeric: true },
              { label: 'Weight', numeric: true },
              { label: 'Impact', numeric: true },
            ],
            rows: data.map((d) => [d.name, d.score.toFixed(1), d.weight.toFixed(1), formatImpact(d.impact)]),
          }}
        >
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data} layout="vertical" margin={{ left: 0, right: 8, top: 4, bottom: 4 }} aria-label={title}>
              <XAxis type="number" domain={domain} hide />
              <YAxis
                type="category"
                dataKey="name"
                width={150}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 12, fill: 'var(--color-foreground)' }}
              />
              <Tooltip
                cursor={{ fill: 'var(--color-muted)' }}
                formatter={(value: unknown) => [formatImpact(value), 'Impact']}
              />
              <ReferenceLine x={0} stroke="var(--viz-axis)" />
              <Bar dataKey="impact" radius={[0, 4, 4, 0]} shape={impactBar} isAnimationActive={false}>
                {data.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
                <LabelList
                  dataKey="impact"
                  position="right"
                  formatter={formatImpact}
                  fontSize={11}
                  fill="var(--color-foreground)"
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
      </CardContent>
    </Card>
  );
});
