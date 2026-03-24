'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { aggregateImpactByTarget } from '@/lib/impact-utils';
import { formatCurrencyShort } from '@/lib/format-utils';
import { useStore } from '@/store';

const CURRENCY_METRICS = new Set([
  'researchFundingAttracted',
  'economicImpactAdded',
  'totalEconomicImpactTechHub',
  'privateInvestmentTarget',
]);

function metricLabel(key: string) {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (value) => value.toUpperCase())
    .trim();
}

function formatMetricValue(key: string, value: number) {
  if (CURRENCY_METRICS.has(key)) {
    return formatCurrencyShort(value);
  }

  return value.toLocaleString();
}

export function KpiTracker() {
  const portfolioConfig = useStore((state) => state.portfolioConfig);
  const impactEntries = useStore((state) => state.impactEntries);

  const impactMetrics = aggregateImpactByTarget(impactEntries);
  const currentMetrics: Record<string, number> = { ...impactMetrics };

  const metrics = Object.entries(portfolioConfig?.performanceTargets.metrics ?? {}).map(([key, target]) => {
    const current = currentMetrics[key] ?? 0;
    const progress = target > 0 ? Math.min(100, (current / target) * 100) : 0;

    return {
      key,
      label: metricLabel(key),
      current,
      target,
      progress,
    };
  });

  return (
    <Card className="border-border/60 shadow-sm">
      <CardHeader>
        <CardTitle>KPI Progress to {portfolioConfig?.performanceTargets.deadline ?? '2031'}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {metrics.map((metric) => (
          <div key={metric.key} className="space-y-2">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="font-medium leading-none">{metric.label}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatMetricValue(metric.key, metric.current)} of {formatMetricValue(metric.key, metric.target)}
                </p>
              </div>
              <p className="text-sm font-semibold">{metric.progress.toFixed(0)}%</p>
            </div>
            <Progress value={metric.progress} className="h-2" />
          </div>
        ))}

        <p className="text-xs text-muted-foreground">
          KPI progress is derived from recorded impact ledger entries mapped to portfolio performance targets.
        </p>
      </CardContent>
    </Card>
  );
}
