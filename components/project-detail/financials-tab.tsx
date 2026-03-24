'use client';

import { memo, useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { Project } from '@/types/project';
import { formatCurrency } from '@/lib/format-utils';

export const FinancialsTab = memo(function FinancialsTab({ project }: { project: Project }) {
  const totalInvestment = (project.budgetCapEx ?? 0) + (project.budgetOpEx ?? 0);

  const chartData = useMemo(() => {
    return [
      { label: 'Investment', amount: -totalInvestment },
      ...project.revenueProjections
        .slice()
        .sort((left, right) => left.year - right.year)
        .map((projection) => ({ label: String(projection.year), amount: projection.amount })),
    ];
  }, [project.revenueProjections, totalInvestment]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard title="CapEx" value={formatCurrency(project.budgetCapEx ?? 0)} />
        <MetricCard title="OpEx" value={formatCurrency(project.budgetOpEx ?? 0)} />
        <MetricCard title="Total Investment" value={formatCurrency(totalInvestment)} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Revenue Projections</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {project.revenueProjections.length > 0 ? project.revenueProjections
              .slice()
              .sort((left, right) => left.year - right.year)
              .map((projection) => (
                <div key={projection.year} className="flex items-center justify-between rounded-lg border p-3">
                  <span className="font-medium">{projection.year}</span>
                  <span className="text-sm text-muted-foreground">{formatCurrency(projection.amount)}</span>
                </div>
              )) : <p className="text-sm text-muted-foreground">No revenue projections available.</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Cash Flow Profile</CardTitle>
          </CardHeader>
          <CardContent className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 12, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="label" />
                <YAxis tickFormatter={(value) => `$${Math.round(value / 1000)}k`} />
                <Tooltip formatter={(value) => formatCurrency(value as number)} />
                <Bar dataKey="amount" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry) => (
                    <Cell key={entry.label} fill={entry.amount < 0 ? '#ef4444' : '#22c55e'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
});

function MetricCard({ title, value }: { title: string; value: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{title}</p>
        <p className="mt-2 text-xl font-bold">{value}</p>
      </CardContent>
    </Card>
  );
}
