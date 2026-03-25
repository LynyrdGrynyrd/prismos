'use client';

import { memo, useMemo } from 'react';
import {
  Bar,
  BarChart,
  LabelList,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from 'recharts';
import { useStore } from '@/store';
import type { StageGateStage } from '@/types/prism-project';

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

/** Navy fill — gray-first principle: single color, no multi-color by stage. */
const BAR_FILL = '#1e3a5f';

export const PrismStageFunnelChart = memo(function PrismStageFunnelChart() {
  const prismProjects = useStore((s) => s.prismProjects);

  const { data, headline } = useMemo(() => {
    // Count active projects (not killed/completed) per stage
    const active = prismProjects.filter(
      (p) => p.status !== 'killed' && p.status !== 'completed',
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
    const heaviest = chartData.reduce(
      (max, d) => (d.count > max.count ? d : max),
      chartData[0],
    );
    const hl =
      total === 0
        ? 'No Active Projects'
        : `${total} Active — Most in ${heaviest.label}`;

    return { data: chartData, headline: hl };
  }, [prismProjects]);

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
            tick={{ fontSize: 12 }}
          />
          <Bar dataKey="count" fill={BAR_FILL} radius={[0, 4, 4, 0]}>
            <LabelList
              dataKey="count"
              position="right"
              style={{ fontSize: 12, fontWeight: 600 }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
});
