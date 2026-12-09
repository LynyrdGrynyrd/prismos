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
import { calculateBucketAllocation } from '@/lib/portfolio-analytics';
import type { StrategicBucket } from '@/types/prism-portfolio';
import type { PrismProject } from '@/types/prism-project';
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
  strategicBuckets?: StrategicBucket[];
}

export const InnovationTypePieChart = memo(function InnovationTypePieChart({
  filterType,
  projects,
  strategicBuckets,
}: InnovationTypePieChartProps) {
  const router = useRouter();

  const bars = useMemo((): BarEntry[] => {
    const buckets = strategicBuckets ?? [];

    if (buckets.length === 0) {
      const active = projects.filter(
        (p) =>
          isActiveProject(p) &&
          (!filterType || p.innovationType.toLowerCase() === filterType.toLowerCase()),
      );
      const counts = new Map<string, number>();
      for (const p of active) {
        const type = p.innovationType.charAt(0).toUpperCase() + p.innovationType.slice(1);
        counts.set(type, (counts.get(type) ?? 0) + 1);
      }
      const total = active.length || 1;
      return Array.from(counts.entries()).map(([name, count]) => {
        const pct = Math.round((count / total) * 100);
        return {
          name,
          value: count,
          label: `${name} — ${count} (${pct}%)`,
          fill: TYPE_COLORS[name] ?? DEFAULT_COLOR,
        };
      });
    }

    const filteredForBuckets = filterType
      ? projects.filter(
          (p) => p.innovationType.toLowerCase() === filterType.toLowerCase(),
        )
      : projects;
    const allocations = calculateBucketAllocation(filteredForBuckets, buckets);
    return allocations
      .filter((a) => a.projectCount > 0)
      .map((a) => ({
        name: a.bucketName,
        value: a.projectCount,
        label: `${a.bucketName} — ${a.projectCount} (${Math.round(a.actualPercent)}%)`,
        fill: TYPE_COLORS[a.bucketName] ?? DEFAULT_COLOR,
      }));
  }, [projects, strategicBuckets, filterType]);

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
