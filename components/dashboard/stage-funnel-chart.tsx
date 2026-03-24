'use client';

import { memo, useMemo } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useStore } from '@/store';

const STAGE_COLORS: Record<string, string> = {
  ideation: 'hsl(var(--chart-1))',
  feasibility: 'hsl(var(--chart-7))',
  development: 'hsl(var(--chart-3))',
  execution: 'hsl(var(--chart-6))',
  commercialization: 'hsl(var(--chart-2))',
  completed: 'hsl(var(--chart-6))',
  'on-hold': 'hsl(var(--chart-4))',
  application: 'hsl(var(--chart-2))',
  cohort: 'hsl(var(--chart-7))',
  pilot: 'hsl(var(--chart-5))',
  scale: 'hsl(var(--chart-8))',
  graduate: 'hsl(var(--chart-6))',
};

const STAGE_ORDER = [
  'application',
  'ideation',
  'cohort',
  'feasibility',
  'development',
  'pilot',
  'execution',
  'scale',
  'commercialization',
  'graduate',
  'completed',
  'on-hold',
];

function stageLabel(stageId: string) {
  return stageId
    .split('-')
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(' ');
}

export const StageFunnelChart = memo(function StageFunnelChart() {
  const projects = useStore((state) => state.projects);

  const data = useMemo(() => {
    const counts = projects.reduce<Record<string, number>>((accumulator, project) => {
      accumulator[project.stageId] = (accumulator[project.stageId] ?? 0) + 1;
      return accumulator;
    }, {});

    return Object.entries(counts)
      .map(([stageId, count]) => ({
        stageId,
        label: stageLabel(stageId),
        count,
        order: STAGE_ORDER.indexOf(stageId),
      }))
      .sort((left, right) => {
        const leftOrder = left.order === -1 ? Number.MAX_SAFE_INTEGER : left.order;
        const rightOrder = right.order === -1 ? Number.MAX_SAFE_INTEGER : right.order;
        return leftOrder - rightOrder;
      });
  }, [projects]);

  return (
    <ResponsiveContainer width="100%" height={320}>
      <BarChart data={data} layout="vertical" margin={{ top: 8, right: 12, bottom: 8, left: 24 }}>
        <XAxis type="number" allowDecimals={false} />
        <YAxis type="category" dataKey="label" width={110} tickLine={false} axisLine={false} />
        <Tooltip cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }} formatter={(value) => [value, 'Projects']} />
        <Bar dataKey="count" radius={[0, 6, 6, 0]}>
          {data.map((entry) => (
            <Cell key={entry.stageId} fill={STAGE_COLORS[entry.stageId] ?? '#94a3b8'} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
});
