'use client';

import { memo, useMemo } from 'react';
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Card, CardContent } from '@/components/ui/card';
import { useStore } from '@/store';

const OUTCOME_COLORS: Record<string, string> = {
  advance: 'hsl(var(--chart-6))',
  hold: 'hsl(var(--chart-3))',
  pivot: 'hsl(var(--chart-7))',
  kill: 'hsl(var(--chart-5))',
};

export const DecisionAnalytics = memo(function DecisionAnalytics() {
  const gateDecisions = useStore((state) => state.gateDecisions);
  const portfolioConfig = useStore((state) => state.portfolioConfig);
  const projects = useStore((state) => state.projects);

  const analytics = useMemo(() => {
    const outcomeCounts = gateDecisions.reduce<Record<string, number>>((accumulator, decision) => {
      accumulator[decision.decision] = (accumulator[decision.decision] ?? 0) + 1;
      return accumulator;
    }, {});

    const killDecisions = gateDecisions.filter((decision) => decision.decision === 'kill');
    const pivotDecisions = gateDecisions.filter((decision) => decision.decision === 'pivot');
    const killRate = gateDecisions.length > 0 ? (killDecisions.length / gateDecisions.length) * 100 : 0;

    const averageStageAtKill = killDecisions.length > 0
      ? killDecisions.reduce((sum, decision) => {
          const project = projects.find((candidate) => candidate.id === decision.projectId);
          const template = portfolioConfig?.stageTemplates.find((candidate) => candidate.id === project?.stageTemplateId);
          const stage = template?.stages.find((candidate) => candidate.id === decision.gateId);
          return sum + ((stage?.order ?? 0) + 1);
        }, 0) / killDecisions.length
      : 0;

    const pivotOutcomes = pivotDecisions.reduce(
      (accumulator, decision) => {
        const project = projects.find((candidate) => candidate.id === decision.projectId);
        if (project?.status === 'active') accumulator.active += 1;
        else if (project?.status === 'pivoted') accumulator.pivoted += 1;
        else accumulator.other += 1;
        return accumulator;
      },
      { active: 0, pivoted: 0, other: 0 },
    );

    return {
      outcomeData: Object.entries(outcomeCounts).map(([name, value]) => ({ name, value })),
      killRate,
      averageStageAtKill,
      pivotOutcomes,
      total: gateDecisions.length,
    };
  }, [gateDecisions, portfolioConfig, projects]);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-border/60 shadow-sm">
          <CardContent className="p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Total Decisions</p>
            <p className="mt-3 text-2xl font-bold">{analytics.total}</p>
          </CardContent>
        </Card>
        <Card className="border-border/60 shadow-sm">
          <CardContent className="p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Kill Rate</p>
            <p className="mt-3 text-2xl font-bold">{analytics.killRate.toFixed(0)}%</p>
          </CardContent>
        </Card>
        <Card className="border-border/60 shadow-sm">
          <CardContent className="p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Avg Stage at Kill</p>
            <p className="mt-3 text-2xl font-bold">{analytics.averageStageAtKill ? analytics.averageStageAtKill.toFixed(1) : '—'}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
        <Card className="border-border/60 shadow-sm">
          <CardContent className="p-4">
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={analytics.outcomeData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={95} innerRadius={45} paddingAngle={2}>
                  {analytics.outcomeData.map((entry) => (
                    <Cell key={entry.name} fill={OUTCOME_COLORS[entry.name] ?? '#94a3b8'} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => [value, 'Decisions']} />
                <Legend verticalAlign="bottom" iconType="circle" formatter={(value: string) => value.charAt(0).toUpperCase() + value.slice(1)} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-sm">
          <CardContent className="space-y-4 p-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Pivot Outcomes</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <Metric label="Active" value={analytics.pivotOutcomes.active} />
                <Metric label="Pivoted" value={analytics.pivotOutcomes.pivoted} />
                <Metric label="Other" value={analytics.pivotOutcomes.other} />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
});

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border bg-muted/30 p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className="mt-2 text-xl font-bold">{value}</p>
    </div>
  );
}
