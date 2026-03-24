'use client';

import { memo, useMemo } from 'react';
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useStore } from '@/store';

const SECTOR_COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-7))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-6))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-5))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-8))',
];

function sectorLabel(sector: string) {
  return sector
    .split('-')
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(' ');
}

export const SectorDistributionChart = memo(function SectorDistributionChart() {
  const projects = useStore((state) => state.projects);

  const data = useMemo(() => {
    const counts = projects.reduce<Record<string, number>>((accumulator, project) => {
      accumulator[project.sector] = (accumulator[project.sector] ?? 0) + 1;
      return accumulator;
    }, {});

    return Object.entries(counts)
      .map(([sector, value]) => ({
        sector,
        name: sectorLabel(sector),
        value,
      }))
      .sort((left, right) => right.value - left.value);
  }, [projects]);

  return (
    <ResponsiveContainer width="100%" height={320}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius="75%" innerRadius={48} paddingAngle={2}>
          {data.map((entry, index) => (
            <Cell key={entry.sector} fill={SECTOR_COLORS[index % SECTOR_COLORS.length]} />
          ))}
        </Pie>
        <Tooltip formatter={(value) => [value, 'Projects']} />
        <Legend verticalAlign="bottom" height={36} />
      </PieChart>
    </ResponsiveContainer>
  );
});
