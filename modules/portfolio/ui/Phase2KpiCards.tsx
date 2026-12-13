'use client';

import { useMemo } from 'react';
import { KILL_RATE_BAND, calculateRdMetrics, killRateVerdict } from '@/modules/portfolio/model/rd-metrics';
import { calculatePortfolioNpvi } from '@/modules/portfolio/model/npvi';
import { calculateProjectedPortfolioNpvi } from '@/modules/portfolio/model/portfolio-projected-npvi';
import { calculatePortfolioTtm } from '@/modules/projects/model';
import { KpiCard } from '@/shared/components/KpiCard';
import type { KpiCardProps } from '@/shared/components/KpiCard';
import { CITATIONS } from '@/shared/components/CitationLink';
import type { RdMetrics } from '@/modules/portfolio/model/rd-metrics-schema';
import type { PrismProject } from '@/modules/projects/model';
import { calculatePortfolioBalance } from '@/modules/strategy/model';
import type { StrategicBucket } from '@/modules/strategy/model';
import { useGateReviews } from '@/modules/gates/ui/GateConditions';
import { formatPercent, todayIso } from '@/shared/lib/format-utils';

/** Slate with no value; else emerald from `emeraldFrom`, amber from `amberFrom`, rose below. */
function percentTone(percent: number | null, emeraldFrom: number, amberFrom: number): KpiCardProps['tone'] {
  if (percent === null) return 'slate';
  if (percent >= emeraldFrom) return 'emerald';
  if (percent >= amberFrom) return 'amber';
  return 'rose';
}

interface Phase2KpiCardsProps {
  projects: PrismProject[];
  portfolioRevenue: number;
  /** Configured strategic buckets — used for the Pipeline Balance KPI. */
  strategicBuckets?: StrategicBucket[];
  /** Lookback window in years for NPVI. Defaults to portfolioSettings.npviLookbackYears via parent. */
  npviLookbackYears?: number;
  metrics?: RdMetrics;
}

export function Phase2KpiCards({
  projects,
  portfolioRevenue,
  strategicBuckets = [],
  npviLookbackYears = 5,
  metrics: precomputedMetrics,
}: Phase2KpiCardsProps) {
  const { reviews, hydrated } = useGateReviews();
  const metrics = useMemo(() => {
    if (precomputedMetrics) return precomputedMetrics;
    const computed = calculateRdMetrics(projects, portfolioRevenue, 0, reviews, todayIso());
    // The on-time rate reads the gate reviews: none until they load.
    return hydrated ? computed : { ...computed, onTimeGateRate: null };
  }, [precomputedMetrics, projects, portfolioRevenue, reviews, hydrated]);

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

  const { killRate, hitRate, onTimeGateRate } = metrics;

  // One band drives the tone, the icon and the hint.
  const killVerdict = killRateVerdict(killRate);
  const killRateTone: KpiCardProps['tone'] = killVerdict === 'healthy' ? 'emerald' : 'amber';
  const killBand = `${KILL_RATE_BAND.low}-${KILL_RATE_BAND.high}% band (PrismOS convention)`;
  const killRateHint = {
    low: `Below the ${killBand}`,
    healthy: `In the ${killBand}`,
    high: `Above the ${killBand}`,
  }[killVerdict];

  // Each band reads the whole percent the tile shows, as Kill Rate does.
  const shown = (fraction: number | null) => (fraction === null ? null : Math.round(fraction * 100));
  // Over 60% is emerald: on a whole percent, 61 and up.
  const onTimeTone = percentTone(shown(onTimeGateRate), 61, 40);

  // Hit-rate bands: Cooper benchmark "best-in-class >50% meet financial
  // objectives" (Winning at New Products 5th ed.). Below 30% indicates
  // systemic over-optimism; 30-50% acceptable; >50% strong.
  const hitRateTone = percentTone(shown(hitRate), 50, 30);

  // PrismOS convention, not Cooper's: 80+ emerald, 50-79 amber, below 50 rose.
  const balanceTone = percentTone(balance?.scorePercent ?? null, 80, 50);

  // NPVI bands (IRI/Cooper 2024): <20% under-performing, 20-25 average, 25-32 best-in-class
  const npviPercent = shown(npvi);
  const npviTone = percentTone(npviPercent, 25, 20);

  const projectedNpviPercent = shown(projectedNpvi);
  const projectedNpviTone = percentTone(projectedNpviPercent, 25, 20);

  // TTM has no target to meet (Cooper notes top-quartile firms launch ~40% faster than median, but
  // gives no industry anchor), so it carries no status: slate, with no icon.
  const ttmTone: KpiCardProps['tone'] = 'slate';

  // A tile with no data is left out: a dash plus setup text tells the reader nothing.
  // With no project killed, launched or active, there is no kill rate to show.
  const tiles: (KpiCardProps & { key: string })[] = [
    ...(metrics.activeCount + metrics.killedCount + metrics.launchedCount === 0
      ? []
      : [{
          key: 'kill',
          title: 'Kill Rate',
          value: formatPercent(killRate * 100, 0),
          tone: killRateTone,
          hint: killRateHint,
          citations: CITATIONS.killRate,
        }]),
    ...(hitRate === null
      ? []
      : [{
          key: 'hit',
          title: 'Hit Rate',
          value: formatPercent(hitRate * 100, 0),
          tone: hitRateTone,
          hint: 'Projects meeting financial objectives (Cooper: >50% strong)',
          citations: CITATIONS.hitRate,
        }]),
    ...(onTimeGateRate === null
      ? []
      : [{
          key: 'on-time',
          title: 'On-Time Gate Rate',
          value: formatPercent(onTimeGateRate * 100, 0),
          tone: onTimeTone,
          citations: CITATIONS.onTimeGateRate,
        }]),
    ...(balance === null
      ? []
      : [{
          key: 'balance',
          title: 'Pipeline Balance',
          value: `${balance.scorePercent}%`,
          tone: balanceTone,
          citations: CITATIONS.strategicBuckets,
        }]),
    ...(npviPercent === null
      ? []
      : [{
          key: 'npvi',
          title: 'NPVI',
          value: formatPercent(npviPercent, 0),
          tone: npviTone,
          hint: `Revenue from products launched in the last ${npviLookbackYears} years (best-in-class: 25-32%)`,
          citations: CITATIONS.npvi,
        }]),
    ...(projectedNpviPercent === null
      ? []
      : [{
          key: 'projected-npvi',
          title: 'Projected NPVI',
          value: formatPercent(projectedNpviPercent, 0),
          tone: projectedNpviTone,
          hint: `Active projects launching in the next ${npviLookbackYears} years (best-in-class: 25-32%)`,
          citations: CITATIONS.projectedNpvi,
        }]),
    ...(ttm.medianActualDays === null
      ? []
      : [{
          key: 'ttm',
          title: 'Median TTM',
          value: `${ttm.medianActualDays}d`,
          tone: ttmTone,
          citations: CITATIONS.ttm,
        }]),
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {tiles.map(({ key, ...tile }, index) => (
        <KpiCard key={key} {...tile} index={index} />
      ))}
    </div>
  );
}
