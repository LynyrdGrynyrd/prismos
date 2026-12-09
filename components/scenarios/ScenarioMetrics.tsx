'use client';

import { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { calculateScenarioResult, compareScenarios } from '@/lib/scenario-engine';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, TrendingDown, Minus, FolderOpen, Target, Zap } from 'lucide-react';
import { InnovationTypeSchema, type PrismProject } from '@/types/prism-project';
import { INNOVATION_TYPE_COLOR } from '@/components/shared/chart-colors';
import { isActiveProject } from '@/lib/project-lifecycle';
import { formatCurrencyShort } from '@/lib/format-utils';
import type { ScenarioResult } from '@/types/scenario';


interface KpiCardProps {
  label: string;
  value: string;
  icon: React.ReactNode;
  delta?: string | null;
  deltaPositive?: boolean | null;
}

function KpiCard({ label, value, icon, delta, deltaPositive }: KpiCardProps) {
  return (
    <Card className="border-border/60 shadow-sm">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-muted-foreground font-medium">{label}</span>
          <span className="text-muted-foreground">{icon}</span>
        </div>
        <p className="text-2xl font-bold">{value}</p>
        {delta !== null && delta !== undefined && (
          <div className="mt-1 flex items-center gap-1">
            {deltaPositive === true && <TrendingUp className="h-3 w-3 text-green-600" />}
            {deltaPositive === false && <TrendingDown className="h-3 w-3 text-red-600" />}
            {deltaPositive === null && <Minus className="h-3 w-3 text-muted-foreground" />}
            <span
              className={`text-xs font-medium ${
                deltaPositive === true
                  ? 'text-green-600'
                  : deltaPositive === false
                  ? 'text-red-600'
                  : 'text-muted-foreground'
              }`}
            >
              {delta}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Returns true/false/null for delta direction (null = no change). */
function deltaDirection(delta: number): boolean | null {
  if (delta > 0) return true;
  if (delta < 0) return false;
  return null;
}

function formatEcv(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '+';
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(0)}K`;
  return `${sign}$${abs.toFixed(0)}`;
}

interface ScenarioMetricsProps {
  includedProjectIds: string[];
  allProjects: PrismProject[];
  baseline?: ScenarioResult | null;
}

export function ScenarioMetrics({
  includedProjectIds,
  allProjects,
  baseline,
}: ScenarioMetricsProps) {
  const result = useMemo(
    () => calculateScenarioResult(allProjects, includedProjectIds),
    [allProjects, includedProjectIds],
  );

  const delta = useMemo(
    () => (baseline ? compareScenarios(baseline, result) : null),
    [baseline, result],
  );

  const totalActiveResources = useMemo(
    () =>
      allProjects
        .filter(isActiveProject)
        .reduce((sum, p) => sum + p.financials.resourcesRemaining, 0),
    [allProjects],
  );

  const utilizationPct =
    totalActiveResources > 0
      ? ((result.totalResources / totalActiveResources) * 100).toFixed(0)
      : '0';

  const ecvDisplay = formatCurrencyShort(result.totalEcv);

  const piDisplay = result.portfolioPi !== null ? result.portfolioPi.toFixed(2) : '—';

  // Fixed type order, so bars keep their place as projects move in and out.
  const innovationBarData = InnovationTypeSchema.options.flatMap((type) => {
    const count = result.innovationBalance[type] ?? 0;
    return count > 0 ? [{ type, count, fill: INNOVATION_TYPE_COLOR[type].fill }] : [];
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <KpiCard
          label="Total ECV"
          value={ecvDisplay}
          icon={<TrendingUp className="h-4 w-4" />}
          delta={delta ? formatEcv(delta.deltaEcv) : null}
          deltaPositive={delta ? deltaDirection(delta.deltaEcv) : null}
        />
        <KpiCard
          label="Portfolio PI"
          value={piDisplay}
          icon={<Target className="h-4 w-4" />}
          delta={
            delta?.deltaPi != null
              ? `${delta.deltaPi > 0 ? '+' : ''}${delta.deltaPi.toFixed(2)} PI`
              : null
          }
          deltaPositive={delta?.deltaPi != null ? deltaDirection(delta.deltaPi) : null}
        />
        <KpiCard
          label="Projects"
          value={String(result.projectCount)}
          icon={<FolderOpen className="h-4 w-4" />}
          delta={
            delta
              ? `${delta.deltaProjectCount > 0 ? '+' : ''}${delta.deltaProjectCount} projects`
              : null
          }
          deltaPositive={delta ? deltaDirection(delta.deltaProjectCount) : null}
        />
        <KpiCard
          label="Resource Utilization"
          value={`${utilizationPct}%`}
          icon={<Zap className="h-4 w-4" />}
          delta={null}
          deltaPositive={null}
        />
      </div>

      {result.aggregateRov !== null && (
        <Card className="border-border/60 shadow-sm">
          <CardHeader className="pb-2 pt-4 px-4">
            <h2 className="text-sm font-semibold">FPOM Summary</h2>
          </CardHeader>
          <CardContent className="px-4 pb-4 flex gap-4">
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Aggregate ROV</p>
              <p className="text-lg font-bold">
                {result.aggregateRov >= 1_000_000
                  ? `$${(result.aggregateRov / 1_000_000).toFixed(1)}M`
                  : `$${(result.aggregateRov / 1_000).toFixed(0)}K`}
              </p>
              {delta?.deltaRov !== null && delta?.deltaRov !== undefined && (
                <Badge
                  variant="outline"
                  className={`text-xs mt-1 ${delta.deltaRov >= 0 ? 'text-green-700 border-green-300' : 'text-red-700 border-red-300'}`}
                >
                  {delta.deltaRov >= 0 ? <TrendingUp className="h-3 w-3 mr-1" /> : <TrendingDown className="h-3 w-3 mr-1" />}
                  {formatEcv(delta.deltaRov)} ROV
                </Badge>
              )}
            </div>
            {result.weightedSuccessFactor !== null && (
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Weighted Success Factor</p>
                <p className="text-lg font-bold">
                  {(result.weightedSuccessFactor * 100).toFixed(0)}%
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {innovationBarData.length > 0 && (
        <Card className="border-border/60 shadow-sm">
          <CardHeader className="pb-2 pt-4 px-4">
            <h2 className="text-sm font-semibold">Innovation Balance</h2>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="sr-only">
              Innovation balance by type: {innovationBarData.map((d) => `${d.type}: ${d.count}`).join(', ')}.
            </p>
            <ResponsiveContainer width="100%" height={120}>
              <BarChart
                data={innovationBarData}
                layout="vertical"
                margin={{ top: 0, right: 16, bottom: 0, left: 80 }}
                aria-label="Innovation balance bar chart"
                role="img"
              >
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis
                  type="category"
                  dataKey="type"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v: string) =>
                    v.charAt(0).toUpperCase() + v.slice(1)
                  }
                  width={76}
                />
                <Tooltip
                  formatter={(value) => [value, 'Projects']}
                  contentStyle={{ fontSize: 12 }}
                />
                <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                  {innovationBarData.map((entry) => (
                    <Cell key={entry.type} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
