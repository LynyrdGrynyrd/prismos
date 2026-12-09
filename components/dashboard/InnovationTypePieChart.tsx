'use client';

import { memo, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from 'recharts';
import { InnovationTypeSchema, type PrismProject } from '@/types/prism-project';
import { isActiveProject } from '@/lib/project-lifecycle';

const TYPE_COLORS: Record<string, string> = {
  Incremental: '#6B7280',      // gray-500
  Adjacent: '#D97706',         // amber-600
  Transformational: '#7C3AED', // violet-600
  Radical: '#DC2626',          // red-600
};

const DEFAULT_COLOR = '#94A3B8'; // slate-400

interface BarEntry {
  name: string;
  value: number;
  label: string;
  fill: string;
}

interface InnovationTypePieChartProps {
  filterType?: string | null;
  projects: PrismProject[];
}

export const InnovationTypePieChart = memo(function InnovationTypePieChart({
  filterType,
  projects,
}: InnovationTypePieChartProps) {
  const router = useRouter();

  // Bar length and label are both project counts. The bars once came from the
  // strategic buckets, whose percentage is an ECV share and which have no
  // Radical bucket, so labels disagreed with lengths and radical projects vanished.
  const bars = useMemo((): BarEntry[] => {
    const active = projects.filter(
      (p) =>
        isActiveProject(p) &&
        (!filterType || p.innovationType.toLowerCase() === filterType.toLowerCase()),
    );
    const total = active.length || 1;
    return InnovationTypeSchema.options.flatMap((type) => {
      const count = active.filter((p) => p.innovationType === type).length;
      if (count === 0) return [];
      const name = type.charAt(0).toUpperCase() + type.slice(1);
      const pct = Math.round((count / total) * 100);
      return [{
        name,
        value: count,
        label: `${name} — ${count} (${pct}%)`,
        fill: TYPE_COLORS[name] ?? DEFAULT_COLOR,
      }];
    });
  }, [projects, filterType]);

  const totalProjects = bars.reduce((s, b) => s + b.value, 0);

  return (
    <div>
      <p className="mb-3 text-sm font-semibold">
        {totalProjects === 0
          ? 'No Active Projects by Type'
          : `${totalProjects} Projects Across ${bars.length} Types`}
      </p>
      <ResponsiveContainer width="100%" height={Math.max(bars.length * 52, 120)}>
        <BarChart
          data={bars}
          layout="vertical"
          margin={{ top: 4, right: 16, bottom: 4, left: 0 }}
          aria-label="Innovation type distribution bar chart"
        >
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="name" hide />
          <Bar
            dataKey="value"
            radius={[0, 4, 4, 0]}
            isAnimationActive={false}
            style={{ cursor: 'pointer' }}
            onClick={(entry) => { if (entry?.name) router.push(`/pipeline?type=${entry.name}`); }}
          >
            {bars.map((b) => (
              <Cell key={b.name} fill={b.fill} />
            ))}
            <LabelList
              dataKey="label"
              position="insideLeft"
              style={{ fill: '#ffffff', fontSize: 12, fontWeight: 500 }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
});
