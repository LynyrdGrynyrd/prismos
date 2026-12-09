'use client';

import { memo, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import {
  Bar,
  BarChart,
  LabelList,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from 'recharts';
import type { StageGateStage } from '@/types/prism-project';
import type { PrismProject } from '@/types/prism-project';
import { isActiveProject } from '@/lib/project-lifecycle';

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

/** Bar fill — navy in light mode, brighter blue in dark for visibility. */
const BAR_FILL_LIGHT = '#1e3a5f';
const BAR_FILL_DARK = '#60a5fa'; /* blue-400 — visible on dark navy bg */

interface PrismStageFunnelChartProps {
  filterType?: string | null;
  projects: PrismProject[];
}

export const PrismStageFunnelChart = memo(function PrismStageFunnelChart({
  filterType,
  projects,
}: PrismStageFunnelChartProps) {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const barFill = resolvedTheme === 'dark' ? BAR_FILL_DARK : BAR_FILL_LIGHT;
  const tickColor = resolvedTheme === 'dark' ? '#94a3b8' : '#374151';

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

    const chartData = STAGE_ORDER.map((stage) => ({
      stage,
      label: STAGE_LABELS[stage] ?? stage,
      count: counts.get(stage) ?? 0,
    }));

    // Active/finding headline per Schwabish guideline 3
    const total = active.length;
    // One entry per stage in STAGE_ORDER, so the list is never empty.
    const heaviest = chartData.reduce((max, d) => (d.count > max.count ? d : max));
    const hl =
      total === 0
        ? 'No Active Projects'
        : `${total} Active — Most in ${heaviest.label}`;

    return { data: chartData, headline: hl };
  }, [projects, filterType]);

  return (
    <div>
      <p className="mb-3 text-sm font-semibold">{headline}</p>
      <ResponsiveContainer width="100%" height={280}>
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 40, bottom: 4, left: 8 }}
        >
          <XAxis type="number" allowDecimals={false} hide />
          <YAxis
            type="category"
            dataKey="label"
            width={100}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12, fill: tickColor }}
          />
          <Bar
            dataKey="count"
            fill={barFill}
            radius={[0, 4, 4, 0]}
            minPointSize={3}
            style={{ cursor: 'pointer' }}
            onClick={(entry) => { const s = (entry as unknown as { stage?: string })?.stage; if (s) router.push(`/pipeline?stage=${s}`); }}
          >
            <LabelList
              dataKey="count"
              position="right"
              style={{ fontSize: 11 }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
});
