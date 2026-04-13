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
import { calculateBucketAllocation } from '@/lib/portfolio-analytics';
import type { PrismProject } from '@/types/prism-project';
import type { StrategicBucket } from '@/types/prism-portfolio';

interface ChartRow {
  name: string;
  target: number;
  actual: number;
}

interface StrategicBucketsChartProps {
  data?: ChartRow[];
  projects?: PrismProject[];
  buckets?: StrategicBucket[];
}

export function StrategicBucketsChart({ data: providedData, projects, buckets }: StrategicBucketsChartProps) {
  const storeBuckets = useStore((s) => s.portfolioSettings.strategicBuckets);
  const storeProjects = useStore((s) => s.prismProjects);
  const resolvedBuckets = buckets ?? storeBuckets;
  const resolvedProjects = projects ?? storeProjects;

  if (!resolvedBuckets || resolvedBuckets.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Configure strategic bucket targets in Settings &rarr; Portfolio.
      </p>
    );
  }

  const data: ChartRow[] =
    providedData ??
    calculateBucketAllocation(resolvedProjects, resolvedBuckets).map((bucket) => ({
      name: bucket.bucketName,
      target: bucket.targetPercent,
      actual: Math.round(bucket.actualPercent),
    }));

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
