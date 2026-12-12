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
  LabelList,
} from 'recharts';
import { calculateScenarioResult, compareScenarios } from '@/modules/scenarios/model/scenario-engine';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { Badge } from '@/shared/ui/badge';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { KpiCard } from '@/shared/components/KpiCard';
import { InnovationTypeSchema, type PrismProject } from '@/modules/projects/model';
import { INNOVATION_TYPE_COLOR } from '@/modules/projects/ui/chart-colors';
import { ChartFrame } from '@/shared/components/ChartFrame';
import { isActiveProject } from '@/modules/projects/model';
import { formatCurrencyShort, NO_VALUE } from '@/shared/lib/format-utils';
import type { ScenarioResult } from '@/modules/scenarios/model/scenario';
import { SectionHeader } from '@/shared/components/SectionHeader';


/** A change from the baseline, as the card's hint: a trend icon and the signed value, never color alone. */
function Delta({ text, positive }: { text: string; positive: boolean | null }) {
  const Icon = positive === true ? TrendingUp : positive === false ? TrendingDown : Minus;
  const color = positive === true ? 'text-emerald-600 dark:text-emerald-400' : positive === false ? 'text-rose-600 dark:text-rose-400' : 'text-muted-foreground';
  return (
    <span className="flex items-center gap-1 font-medium text-foreground">
      <Icon className={`h-3 w-3 shrink-0 ${color}`} aria-hidden="true" />
      {text}
    </span>
  );
}

const AND = new Intl.ListFormat('en', { type: 'conjunction' });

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

  const piDisplay = result.portfolioPi !== null ? result.portfolioPi.toFixed(2) : NO_VALUE;

  // Fixed type order, so bars keep their place as projects move in and out.
  const innovationBarData = InnovationTypeSchema.options.flatMap((type) => {
    const count = result.innovationBalance[type] ?? 0;
    const name = type.charAt(0).toUpperCase() + type.slice(1);
    return count > 0 ? [{ name, count, fill: INNOVATION_TYPE_COLOR[type].fill }] : [];
  });
  const mostOfType = Math.max(0, ...innovationBarData.map((d) => d.count));
  const leadingTypes = innovationBarData.filter((d) => d.count === mostOfType).map((d) => d.name);
  const balanceTitle =
    leadingTypes.length > 1
      ? `${AND.format(leadingTypes)} Tie at ${mostOfType} ${mostOfType === 1 ? 'Project' : 'Projects'} Each`
      : `${leadingTypes[0]} Leads: ${mostOfType} of ${result.projectCount} Projects`;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <KpiCard
          title="Total ECV"
          value={ecvDisplay}
          tone="slate"
          index={0}
          hint={delta ? <Delta text={formatEcv(delta.deltaEcv)} positive={deltaDirection(delta.deltaEcv)} /> : undefined}
        />
        <KpiCard
          title="Portfolio PI"
          value={piDisplay}
          tone="slate"
          index={1}
          hint={
            delta?.deltaPi != null ? (
              <Delta text={`${delta.deltaPi > 0 ? '+' : ''}${delta.deltaPi.toFixed(2)} PI`} positive={deltaDirection(delta.deltaPi)} />
            ) : undefined
          }
        />
        <KpiCard
          title="Projects"
          value={String(result.projectCount)}
          tone="slate"
          index={2}
          hint={
            delta ? (
              <Delta
                text={`${delta.deltaProjectCount > 0 ? '+' : ''}${delta.deltaProjectCount} projects`}
                positive={deltaDirection(delta.deltaProjectCount)}
              />
            ) : undefined
          }
        />
        <KpiCard title="Resource Utilization" value={`${utilizationPct}%`} tone="slate" index={3} />
      </div>

      {result.aggregateRov !== null && (
        <Card className="border-border/60 shadow-sm">
          <CardHeader className="pb-2 pt-4 px-4">
            <SectionHeader title="FPOM Summary" className="mb-0" />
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
            <SectionHeader title="Innovation Balance" className="mb-0" />
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <ChartFrame
              title={balanceTitle}
              table={{
                columns: [{ label: 'Type' }, { label: 'Projects', numeric: true }, { label: 'Share', numeric: true }],
                rows: innovationBarData.map((d) => [
                  d.name,
                  d.count,
                  `${Math.round((d.count / result.projectCount) * 100)}%`,
                ]),
              }}
            >
              <ResponsiveContainer width="100%" height={Math.max(innovationBarData.length * 40, 80)}>
                <BarChart data={innovationBarData} layout="vertical" margin={{ top: 0, right: 32, bottom: 0, left: 8 }} aria-label={balanceTitle}>
                  <XAxis type="number" domain={[0, 'dataMax']} hide />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={120}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }}
                  />
                  <Tooltip
                    formatter={(value) => [value, 'Projects']}
                    cursor={{ fill: 'var(--color-muted)' }}
                    contentStyle={{ fontSize: 12 }}
                  />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]} isAnimationActive={false}>
                    {innovationBarData.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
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
          </CardContent>
        </Card>
      )}
    </div>
  );
}
