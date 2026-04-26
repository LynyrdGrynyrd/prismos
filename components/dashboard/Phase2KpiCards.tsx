'use client';

import { useMemo } from 'react';
import { calculateRdMetrics } from '@/lib/rd-metrics';
import { detectGridlock } from '@/lib/gridlock';
import {
  calculatePortfolioBalance,
  calculatePortfolioNpvi,
} from '@/lib/portfolio-balance';
import { calculateProjectedPortfolioNpvi } from '@/lib/portfolio-projected-npvi';
import { calculatePortfolioTtm } from '@/lib/time-to-market';
import { KpiCard } from '@/components/shared/KpiCard';
import type { KpiCardProps } from '@/components/shared/KpiCard';
import { CITATIONS } from '@/components/shared/CitationLink';
import type { GridlockResult } from '@/lib/gridlock';
import type { RdMetrics } from '@/types/rd-metrics';
import type { PrismProject } from '@/types/prism-project';
import type { StrategicBucket } from '@/types/prism-portfolio';

interface Phase2KpiCardsProps {
  projects: PrismProject[];
  portfolioRevenue: number;
  gridlockThreshold: number;
  /** Configured strategic buckets — used for the Pipeline Balance KPI. */
  strategicBuckets?: StrategicBucket[];
  /** Lookback window in years for NPVI. Defaults to portfolioSettings.npviLookbackYears via parent. */
  npviLookbackYears?: number;
  gridlock?: GridlockResult;
  metrics?: RdMetrics;
}

export function Phase2KpiCards({
  projects,
  portfolioRevenue,
  gridlockThreshold,
  strategicBuckets = [],
  npviLookbackYears = 5,
  gridlock: precomputedGridlock,
  metrics: precomputedMetrics,
}: Phase2KpiCardsProps) {
  const gridlock = useMemo(
    () => precomputedGridlock ?? detectGridlock(projects, gridlockThreshold),
    [precomputedGridlock, projects, gridlockThreshold],
  );

  const metrics = useMemo(
    () => precomputedMetrics ?? calculateRdMetrics(projects, portfolioRevenue, 0),
    [precomputedMetrics, projects, portfolioRevenue],
  );

  const balance = useMemo(
    () => calculatePortfolioBalance(projects, strategicBuckets),
    [projects, strategicBuckets],
  );

  const npvi = useMemo(
    () => calculatePortfolioNpvi(projects, portfolioRevenue, npviLookbackYears),
    [projects, portfolioRevenue, npviLookbackYears],
  );

  const projectedNpvi = useMemo(
    () => calculateProjectedPortfolioNpvi(projects, portfolioRevenue, npviLookbackYears),
    [projects, portfolioRevenue, npviLookbackYears],
  );

  const ttm = useMemo(() => calculatePortfolioTtm(projects), [projects]);

  const gridlockTone: KpiCardProps['tone'] =
    gridlock.severity === 'critical' ? 'rose' : gridlock.severity === 'warning' ? 'amber' : 'emerald';

  const { killRate, hitRate, onTimeGateRate } = metrics;

  const killRateTone: KpiCardProps['tone'] =
    killRate * 100 < 15 || killRate * 100 > 60 ? 'amber' : 'emerald';

  const onTimeTone: KpiCardProps['tone'] =
    onTimeGateRate === null
      ? 'slate'
      : onTimeGateRate > 0.6
        ? 'emerald'
        : onTimeGateRate >= 0.4
          ? 'amber'
          : 'rose';

  // Hit-rate bands: Cooper benchmark "best-in-class >50% meet financial
  // objectives" (Winning at New Products 5th ed.). Below 30% indicates
  // systemic over-optimism; 30-50% acceptable; >50% strong.
  const hitRateTone: KpiCardProps['tone'] =
    hitRate === null
      ? 'slate'
      : hitRate >= 0.5
        ? 'emerald'
        : hitRate >= 0.3
          ? 'amber'
          : 'rose';

  // Cooper bands: <50 amber/rose; 50-80 amber; >80 emerald
  const balanceTone: KpiCardProps['tone'] = !balance.hasBuckets
    ? 'slate'
    : balance.scorePercent >= 80
      ? 'emerald'
      : balance.scorePercent >= 50
        ? 'amber'
        : 'rose';

  // NPVI bands (IRI/Cooper 2024): <20% under-performing, 20-25 average, 25-32 best-in-class
  const npviPercent = npvi === null ? null : npvi * 100;
  const npviTone: KpiCardProps['tone'] =
    npviPercent === null
      ? 'slate'
      : npviPercent >= 25
        ? 'emerald'
        : npviPercent >= 20
          ? 'amber'
          : 'rose';

  const projectedNpviPercent = projectedNpvi === null ? null : projectedNpvi * 100;
  const projectedNpviTone: KpiCardProps['tone'] =
    projectedNpviPercent === null
      ? 'slate'
      : projectedNpviPercent >= 25
        ? 'emerald'
        : projectedNpviPercent >= 20
          ? 'amber'
          : 'rose';

  // TTM tone: Cooper notes top-quartile firms launch ~40% faster than median.
  // Without an industry-pegged anchor we use a relative band: more launches = more confidence.
  // Slate when no completed launches yet; otherwise emerald (informational, not a pass/fail KPI).
  const ttmTone: KpiCardProps['tone'] = ttm.medianActualDays === null ? 'slate' : 'emerald';

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      <KpiCard
        title="Pipeline Health"
        value={`${gridlock.activeCount}/${gridlock.threshold}`}
        tone={gridlockTone}
        hint={gridlock.message}
        index={0}
        citations={CITATIONS.pipelineHealth}
      />
      <KpiCard
        title="Kill Rate"
        value={`${(killRate * 100).toFixed(0)}%`}
        tone={killRateTone}
        hint="Cooper benchmark: 30-50% kill rate is healthy"
        index={1}
        citations={CITATIONS.killRate}
      />
      <KpiCard
        title="Hit Rate"
        value={hitRate === null ? '—' : `${(hitRate * 100).toFixed(0)}%`}
        tone={hitRateTone}
        hint="Projects meeting financial objectives (Cooper: >50% strong)"
        index={2}
        citations={CITATIONS.hitRate}
      />
      <KpiCard
        title="On-Time Gate Rate"
        value={onTimeGateRate === null ? '—' : `${(onTimeGateRate * 100).toFixed(0)}%`}
        tone={onTimeTone}
        hint="Gates reached on schedule"
        index={3}
        citations={CITATIONS.onTimeGateRate}
      />
      <KpiCard
        title="Pipeline Balance"
        value={balance.hasBuckets ? `${balance.scorePercent}%` : '—'}
        tone={balanceTone}
        hint={
          balance.hasBuckets
            ? 'Alignment of actual ECV vs strategic-bucket targets'
            : 'Configure strategic buckets in Settings → Portfolio'
        }
        index={4}
        citations={CITATIONS.strategicBuckets}
      />
      <KpiCard
        title="NPVI"
        value={npviPercent === null ? '—' : `${npviPercent.toFixed(0)}%`}
        tone={npviTone}
        hint={
          npviPercent === null
            ? 'Set portfolio revenue in Settings → Portfolio'
            : `% revenue from products launched in last ${npviLookbackYears} yrs (best-in-class: 25-32%)`
        }
        index={5}
        citations={CITATIONS.npvi}
      />
      <KpiCard
        title="Projected NPVI"
        value={projectedNpviPercent === null ? '—' : `${projectedNpviPercent.toFixed(0)}%`}
        tone={projectedNpviTone}
        hint={
          projectedNpviPercent === null
            ? 'Set portfolio revenue + project targetLaunchDates'
            : `Forward-looking: % from active projects launching in next ${npviLookbackYears} yrs (PrismOS extension)`
        }
        index={6}
        citations={CITATIONS.projectedNpvi}
      />
      <KpiCard
        title="Median TTM"
        value={ttm.medianActualDays === null ? '—' : `${ttm.medianActualDays}d`}
        tone={ttmTone}
        hint={
          ttm.medianActualDays === null
            ? 'No completed launches yet — set actualLaunchDate to populate'
            : `Median creation→launch across ${ttm.completedTtm.length} completed projects`
        }
        index={7}
        citations={CITATIONS.ttm}
      />
    </div>
  );
}
