'use client';

import { memo, useMemo } from 'react';
import { Cell, Label, Pie, PieChart, ResponsiveContainer } from 'recharts';
import type { PieLabelRenderProps } from 'recharts';
import { useStore } from '@/store';
import { calculateBucketAllocation } from '@/lib/portfolio-analytics';

/**
 * Muted-then-accent palette for innovation type donut.
 * Max 5 slices per spec. WCAG AA compliant hues.
 */
const TYPE_COLORS: Record<string, string> = {
  Incremental: '#6B7280',     // gray-500
  Adjacent: '#D97706',        // amber-600
  Transformational: '#7C3AED', // violet-600
  Radical: '#DC2626',          // red-600
};

const DEFAULT_COLOR = '#94A3B8'; // slate-400

interface PieSlice {
  name: string;
  value: number;
  actualPercent: number;
  targetPercent: number;
  fill: string;
}

/**
 * Custom label rendered directly on slices (no legend).
 * Shows type name + actual% vs target%.
 * Accepts PieLabelRenderProps and reads custom fields from the payload.
 */
function renderDirectLabel(props: PieLabelRenderProps) {
  const cx = Number(props.cx ?? 0);
  const cy = Number(props.cy ?? 0);
  const midAngle = Number(props.midAngle ?? 0);
  const outerRadius = Number(props.outerRadius ?? 0);
  const name = String(props.name ?? '');
  // Custom fields from PieSlice are passed through by Recharts alongside standard props
  const { actualPercent: rawActual, targetPercent: rawTarget } = props as PieLabelRenderProps & {
    actualPercent?: number;
    targetPercent?: number;
  };
  const actualPercent = Number(rawActual ?? 0);
  const targetPercent = Number(rawTarget ?? 0);

  const RADIAN = Math.PI / 180;
  const radius = outerRadius + 24;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);

  return (
    <text
      x={x}
      y={y}
      textAnchor={x > cx ? 'start' : 'end'}
      dominantBaseline="central"
      className="fill-foreground text-[11px]"
    >
      <tspan fontWeight={600}>{name}</tspan>
      <tspan x={x} dy={14} className="fill-muted-foreground text-[10px]">
        {actualPercent.toFixed(0)}% actual / {targetPercent.toFixed(0)}% target
      </tspan>
    </text>
  );
}

export const InnovationTypePieChart = memo(function InnovationTypePieChart() {
  const prismProjects = useStore((s) => s.prismProjects);
  const prismPortfolio = useStore((s) => s.prismPortfolio);

  const slices = useMemo((): PieSlice[] => {
    const buckets = prismPortfolio?.settings?.strategicBuckets ?? [];
    if (buckets.length === 0) {
      // Fallback: count by innovationType directly
      const active = prismProjects.filter(
        (p) => p.status !== 'killed' && p.status !== 'completed',
      );
      const counts = new Map<string, number>();
      for (const p of active) {
        const type = p.innovationType.charAt(0).toUpperCase() + p.innovationType.slice(1);
        counts.set(type, (counts.get(type) ?? 0) + 1);
      }
      const total = active.length || 1;
      return Array.from(counts.entries()).map(([name, count]) => ({
        name,
        value: count,
        actualPercent: (count / total) * 100,
        targetPercent: 0,
        fill: TYPE_COLORS[name] ?? DEFAULT_COLOR,
      }));
    }

    const allocations = calculateBucketAllocation(prismProjects, buckets);
    return allocations
      .filter((a) => a.projectCount > 0)
      .map((a) => ({
        name: a.bucketName,
        value: a.projectCount,
        actualPercent: a.actualPercent,
        targetPercent: a.targetPercent,
        fill: TYPE_COLORS[a.bucketName] ?? DEFAULT_COLOR,
      }));
  }, [prismProjects, prismPortfolio]);

  const totalProjects = slices.reduce((s, sl) => s + sl.value, 0);

  return (
    <div>
      <p className="mb-3 text-sm font-semibold">
        {totalProjects === 0
          ? 'No Active Projects by Type'
          : `${totalProjects} Projects Across ${slices.length} Types`}
      </p>
      <ResponsiveContainer width="100%" height={280}>
        <PieChart>
          <Pie
            data={slices}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={50}
            outerRadius={85}
            paddingAngle={2}
            label={renderDirectLabel}
            labelLine={false}
          >
            {slices.map((s) => (
              <Cell key={s.name} fill={s.fill} />
            ))}
            <Label
              value={`${totalProjects}`}
              position="center"
              className="fill-foreground text-lg font-bold"
            />
          </Pie>
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
});
