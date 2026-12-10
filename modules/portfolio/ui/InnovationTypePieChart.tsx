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
import { InnovationTypeSchema, type InnovationType, type PrismProject } from '@/modules/projects/model';
import { ACTIVE_PROJECT_STATUSES, isActiveProject } from '@/modules/projects/model';
import { INNOVATION_TYPE_COLOR } from '@/modules/projects/ui/chart-colors';
import { ChartFrame } from '@/shared/components/ChartFrame';

const AND = new Intl.ListFormat('en', { type: 'conjunction' });

interface BarEntry {
  type: InnovationType;
  name: string;
  value: number;
  /** Share of active projects, the one number at the bar end. */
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
  // strategic buckets, whose percentage is a share of money, not of projects, and
  // which may have no Radical bucket, so labels disagreed with lengths and radical
  // projects vanished.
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
      return [{ type, name, value: count, label: `${pct}%`, fill: INNOVATION_TYPE_COLOR[type].fill }];
    });
  }, [projects, filterType]);

  const totalProjects = bars.reduce((s, b) => s + b.value, 0);
  const most = Math.max(0, ...bars.map((b) => b.value));
  const leaders = bars.filter((b) => b.value === most).map((b) => b.name);
  const title =
    totalProjects === 0
      ? 'No Active Projects by Type'
      : leaders.length > 1
        ? `${AND.format(leaders)} Tie at ${most} ${most === 1 ? 'Project' : 'Projects'} Each`
        : `${leaders[0]} Leads: ${most} of ${totalProjects} Projects`;

  // Nothing to plot: the title says so, with no empty axes or table.
  if (totalProjects === 0) return <ChartFrame title={title}>{null}</ChartFrame>;

  return (
    <ChartFrame
      title={title}
      table={{
        columns: [{ label: 'Type' }, { label: 'Projects', numeric: true }, { label: 'Share', numeric: true }],
        rows: bars.map((b) => [b.name, b.value, b.label]),
      }}
    >
      <ResponsiveContainer width="100%" height={Math.max(bars.length * 52, 120)}>
        <BarChart
          data={bars}
          layout="vertical"
          margin={{ top: 4, right: 48, bottom: 4, left: 8 }}
          aria-label={title}
        >
          <XAxis type="number" domain={[0, 'dataMax']} hide />
          <YAxis
            type="category"
            dataKey="name"
            width={120}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }}
          />
          <Bar
            dataKey="value"
            radius={[0, 4, 4, 0]}
            isAnimationActive={false}
            style={{ cursor: 'pointer' }}
            onClick={(entry) => {
              const { type } = entry as unknown as Partial<BarEntry>;
              if (!type) return;
              // The active statuses go along, so the pipeline lists what the bar counted.
              const query = new URLSearchParams({ type });
              for (const status of ACTIVE_PROJECT_STATUSES) query.append('status', status);
              router.push(`/pipeline?${query}`);
            }}
          >
            {bars.map((b) => (
              <Cell key={b.name} fill={b.fill} />
            ))}
            <LabelList
              dataKey="label"
              position="right"
              style={{ fontSize: 12, fill: 'var(--color-foreground)' }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
});
