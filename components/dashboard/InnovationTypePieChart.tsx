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
import { INNOVATION_TYPE_COLOR } from '@/components/shared/chart-colors';

interface BarEntry {
  name: string;
  value: number;
  label: string;
  fill: string;
  ink: string;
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
        ...INNOVATION_TYPE_COLOR[type],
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
              content={({ x, y, height, value, index }) => (
                <text
                  x={Number(x) + 8}
                  y={Number(y) + Number(height) / 2}
                  dominantBaseline="central"
                  fontSize={12}
                  fontWeight={500}
                  fill={bars[index ?? 0]?.ink}
                >
                  {value}
                </text>
              )}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
});
