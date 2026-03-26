'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { useStore } from '@/store';

interface ChartRow {
  name: string;
  target: number;
  actual: number;
}

export function StrategicBucketsChart() {
  const buckets = useStore((s) => s.portfolioSettings.strategicBuckets);
  const projects = useStore((s) => s.prismProjects);

  if (!buckets || buckets.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Configure strategic bucket targets in Settings &rarr; Portfolio.
      </p>
    );
  }

  const activeProjects = projects.filter((p) => p.status === 'active');
  const totalActive = activeProjects.length;

  const actualByType: Record<string, number> = {};
  for (const project of activeProjects) {
    const key = project.innovationType.toLowerCase();
    actualByType[key] = (actualByType[key] ?? 0) + 1;
  }

  const data: ChartRow[] = buckets.map((bucket) => {
    const key = bucket.name.toLowerCase();
    const count = actualByType[key] ?? 0;
    const actual = totalActive > 0 ? Math.round((count / totalActive) * 100) : 0;
    return {
      name: bucket.name,
      target: bucket.targetAllocationPercent,
      actual,
    };
  });

  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, bottom: 4, left: 8 }}>
        <XAxis
          type="number"
          domain={[0, 100]}
          tickFormatter={(v: number) => `${v}%`}
          tick={{ fontSize: 12 }}
        />
        <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 12 }} />
        <Tooltip formatter={(value) => `${value}%`} />
        <Legend />
        <Bar dataKey="target" name="Target" fill="#f59e0b" radius={[0, 3, 3, 0]} />
        <Bar dataKey="actual" name="Actual" fill="#1e3a5f" radius={[0, 3, 3, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
