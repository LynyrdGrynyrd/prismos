'use client';

import { memo, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  Rectangle,
  ResponsiveContainer,
  XAxis,
  YAxis,
  type BarShapeProps,
} from 'recharts';
import type { StageGateStage } from '@/modules/projects/model';
import type { PrismProject } from '@/modules/projects/model';
import { ACTIVE_PROJECT_STATUSES, isActiveProject } from '@/modules/projects/model';
import { ChartFrame } from '@/shared/components/ChartFrame';

// A custom shape keeps zero-width bars in the series, so an empty stage still gets
// its "0" label; Recharts drops a zero bar and its label otherwise.
const stageBar = (props: BarShapeProps) => <Rectangle {...props} />;

/**
 * Stage order matching the Cooper stage-gate process (Discovery → Launch).
 * post-launch excluded from the funnel since those projects are done.
 */
const STAGE_ORDER: StageGateStage[] = [
  'discovery',
  'scoping',
  'business-case',
  'development',
  'testing',
  'launch',
  'post-launch',
];

const STAGE_LABELS: Record<string, string> = {
  discovery: 'Discovery',
  scoping: 'Scoping',
  'business-case': 'Business Case',
  development: 'Development',
  testing: 'Testing',
  launch: 'Launch',
  'post-launch': 'Post-Launch',
};

const AND = new Intl.ListFormat('en', { type: 'conjunction' });

interface PrismStageFunnelChartProps {
  filterType?: string | null;
  projects: PrismProject[];
}

export const PrismStageFunnelChart = memo(function PrismStageFunnelChart({
  filterType,
  projects,
}: PrismStageFunnelChartProps) {
  const router = useRouter();

  const { data, headline } = useMemo(() => {
    // Count active projects (not killed/completed) per stage, optionally filtered by type
    const active = projects.filter(
      (p) =>
        isActiveProject(p) &&
        (!filterType || p.innovationType.toLowerCase() === filterType.toLowerCase()),
    );

    const counts = new Map<string, number>();
    for (const stage of STAGE_ORDER) {
      counts.set(stage, 0);
    }
    for (const p of active) {
      counts.set(p.stage, (counts.get(p.stage) ?? 0) + 1);
    }

    // The title names the busiest stage (every one, on a tie) and only those bars
    // leave gray, so the color points at what the title says.
    const most = Math.max(...counts.values());
    const chartData = STAGE_ORDER.map((stage) => {
      const count = counts.get(stage) ?? 0;
      return {
        stage,
        label: STAGE_LABELS[stage] ?? stage,
        count,
        busiest: count > 0 && count === most,
      };
    });

    const total = active.length;
    const busiest = chartData.filter((d) => d.busiest).map((d) => d.label);
    const hl =
      total === 0
        ? 'No Active Projects'
        : `${total} Active, Most in ${AND.format(busiest)}`;

    return { data: chartData, headline: hl };
  }, [projects, filterType]);

  // Nothing to plot: the title says so, with no empty bars or table.
  if (data.every((d) => d.count === 0)) return <ChartFrame title={headline}>{null}</ChartFrame>;

  return (
    <ChartFrame
      title={headline}
      table={{
        columns: [{ label: 'Stage' }, { label: 'Projects', numeric: true }],
        rows: data.map((d) => [d.label, d.count]),
      }}
    >
      <ResponsiveContainer width="100%" height={280}>
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 40, bottom: 4, left: 8 }}
          aria-label={headline}
        >
          <XAxis type="number" allowDecimals={false} hide />
          <YAxis
            type="category"
            dataKey="label"
            width={112}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }}
          />
          <Bar
            dataKey="count"
            radius={[0, 4, 4, 0]}
            shape={stageBar}
            isAnimationActive={false}
            style={{ cursor: 'pointer' }}
            onClick={(entry) => {
              const s = (entry as unknown as { stage?: string })?.stage;
              if (!s) return;
              // The type chip and the active statuses go along, so the pipeline lists what the bar counted.
              const query = new URLSearchParams({ stage: s, ...(filterType && { type: filterType.toLowerCase() }) });
              for (const status of ACTIVE_PROJECT_STATUSES) query.append('status', status);
              router.push(`/pipeline?${query}`);
            }}
          >
            {data.map((d) => (
              <Cell key={d.stage} fill={d.busiest ? 'var(--viz-emphasis)' : 'var(--viz-context)'} />
            ))}
            <LabelList
              dataKey="count"
              position="right"
              style={{ fontSize: 12, fill: 'var(--color-foreground)' }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
});
