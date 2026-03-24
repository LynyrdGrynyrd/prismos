'use client';

import { memo } from 'react';
import { Radar, RadarChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis, ResponsiveContainer } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { formatCurrency } from '@/lib/prism-calculations';
import { useStore } from '@/store';
import { PRISM_CRITERIA } from '@/types/prism';

function psTone(ps: number) {
  if (ps >= 70) return 'text-emerald-600';
  if (ps >= 40) return 'text-amber-600';
  return 'text-red-600';
}

export const ResultsPanel = memo(function ResultsPanel({ scenarioId }: { scenarioId: string }) {
  const evaluation = useStore((state) => state.currentEvaluation);
  const scenario = evaluation?.scenarios.find((candidate) => candidate.scenarioId === scenarioId);

  if (!scenario) {
    return null;
  }

  const radarData = PRISM_CRITERIA.map((criterion) => ({
    criterion: criterion.id,
    score: scenario.calculations.mainScores[criterion.id] ?? 0,
  }));

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-1">
        <MetricCard title="Total Score" value={scenario.calculations.totalScore.toFixed(1)} />
        <MetricCard title="Present Value" value={formatCurrency(scenario.calculations.pv)} />
        <MetricCard title="ECV" value={formatCurrency(scenario.calculations.ecv)} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Probability of Success</CardTitle>
        </CardHeader>
        <CardContent>
          <p className={`text-3xl font-bold ${psTone(scenario.calculations.ps)}`}>
            {scenario.calculations.ps.toFixed(1)}%
          </p>
          <Progress value={scenario.calculations.ps} className="mt-4 h-2" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Criteria Profile</CardTitle>
        </CardHeader>
        <CardContent className="h-[320px]">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={radarData} outerRadius="70%">
              <PolarGrid />
              <PolarAngleAxis dataKey="criterion" />
              <PolarRadiusAxis domain={[0, 10]} />
              <Radar dataKey="score" stroke="#2563eb" fill="#2563eb" fillOpacity={0.35} />
            </RadarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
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
