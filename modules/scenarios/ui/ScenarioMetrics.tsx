'use client';

import { useMemo } from 'react';
import { calculateScenarioResult, compareScenarios } from '@/modules/scenarios/model/scenario-engine';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { Badge } from '@/shared/ui/badge';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { KpiCard } from '@/shared/components/KpiCard';
import { InnovationTypeSchema, type PrismProject } from '@/modules/projects/model';
import { INNOVATION_TYPE_COLOR } from '@/modules/projects/ui/chart-colors';
import { aiAdoptionNote } from '@/modules/projects/ui/product-scope';
import { ChartFrame } from '@/shared/components/ChartFrame';
import { BarList } from '@/shared/components/charts/BarList';
import { isActiveProject } from '@/modules/projects/model';
import { formatCurrencyShort, formatPercent, NO_VALUE } from '@/shared/lib/format-utils';
import type { ScenarioResult } from '@/modules/scenarios/model/scenario';
import { SectionHeader } from '@/shared/components/SectionHeader';


/** A change from the baseline, as the card's hint: a trend icon and the signed value, never color alone. */
function Delta({ text, positive }: { text: string; positive: boolean | null }) {
  let Icon = Minus;
  let color = 'text-muted-foreground';
  if (positive === true) {
    Icon = TrendingUp;
    color = 'text-emerald-600 dark:text-emerald-400';
  } else if (positive === false) {
    Icon = TrendingDown;
    color = 'text-rose-600 dark:text-rose-400';
  }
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

  // With no active resources there is nothing to use: no share, not 0% (A-31).
  const utilizationDisplay =
    totalActiveResources > 0
      ? `${((result.totalResources / totalActiveResources) * 100).toFixed(0)}%`
      : NO_VALUE;

  const ecvDisplay = formatCurrencyShort(result.totalEcv);

  const piDisplay = result.portfolioPi !== null ? result.portfolioPi.toFixed(2) : NO_VALUE;

  // Fixed type order, so bars keep their place as projects move in and out.
  const innovationBarData = InnovationTypeSchema.options.flatMap((type) => {
    const count = result.innovationBalance[type] ?? 0;
    const name = type.charAt(0).toUpperCase() + type.slice(1);
    return count > 0 ? [{ name, count, fill: INNOVATION_TYPE_COLOR[type].fill }] : [];
  });
  // AI-adoption projects have no innovation type (S-12): the shares are of the typed projects.
  const typedCount = innovationBarData.reduce((sum, d) => sum + d.count, 0);
  const mostOfType = Math.max(0, ...innovationBarData.map((d) => d.count));
  const leadingTypes = innovationBarData.filter((d) => d.count === mostOfType).map((d) => d.name);
  let balanceTitle = `${leadingTypes[0]} Leads: ${mostOfType} of ${typedCount} Projects`;
  // One type has them all: it does not lead "1 of 1 Projects" (A-38).
  if (innovationBarData.length === 1) balanceTitle = typedCount === 1 ? `The One Project Is ${leadingTypes[0]}` : `All ${typedCount} Projects Are ${leadingTypes[0]}`;
  else if (leadingTypes.length > 1) balanceTitle = `${AND.format(leadingTypes)} Tie at ${mostOfType} ${mostOfType === 1 ? 'Project' : 'Projects'} Each`;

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
                text={`${delta.deltaProjectCount > 0 ? '+' : ''}${delta.deltaProjectCount} ${Math.abs(delta.deltaProjectCount) === 1 ? 'project' : 'projects'}`}
                positive={deltaDirection(delta.deltaProjectCount)}
              />
            ) : undefined
          }
        />
        <KpiCard title="Resource Utilization" value={utilizationDisplay} tone="slate" index={3} />
      </div>
      {result.projectsWithoutEcv > 0 && (
        <p className="text-xs text-muted-foreground">
          Portfolio PI excludes {result.projectsWithoutEcv} {result.projectsWithoutEcv === 1 ? 'project' : 'projects'} without an ECV.
        </p>
      )}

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
              {delta?.deltaRov != null && (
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
                  {formatPercent(result.weightedSuccessFactor * 100, 0)}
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
              notes={aiAdoptionNote(result.projectCount - typedCount) ?? undefined}
              table={{
                columns: [{ label: 'Type' }, { label: 'Projects', numeric: true }, { label: 'Share', numeric: true }],
                rows: innovationBarData.map((d) => [
                  d.name,
                  d.count,
                  `${Math.round((d.count / typedCount) * 100)}%`,
                ]),
              }}
            >
              <BarList
                label={balanceTitle}
                items={innovationBarData.map((d) => ({ key: d.name, label: d.name, value: d.count, color: d.fill }))}
              />
            </ChartFrame>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
