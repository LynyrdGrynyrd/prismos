'use client';

import { useMemo } from 'react';
import { LATE_KILL_MARK, calculateRdMetrics } from '@/modules/portfolio/model/rd-metrics';
import { calculatePortfolioNpvi, npviBand, NPVI_BENCHMARK_HIGH, NPVI_BENCHMARK_LOW, type NpviBand } from '@/modules/portfolio/model/npvi';
import { calculateProjectedPortfolioNpvi } from '@/modules/portfolio/model/portfolio-projected-npvi';
import { calculatePortfolioTtm } from '@/modules/projects/model';
import { KpiCard } from '@/shared/components/KpiCard';
import type { KpiCardProps } from '@/shared/components/KpiCard';
import { CITATIONS } from '@/shared/components/CitationLink';
import type { PrismProject } from '@/modules/projects/model';
import { calculatePortfolioBalance } from '@/modules/strategy/model';
import type { StrategicBucket } from '@/modules/strategy/model';
import { useGateReviews } from '@/modules/gates/ui/GateConditions';
import { formatPercent, todayIso } from '@/shared/lib/format-utils';

const NPVI_TONE: Record<NpviBand, KpiCardProps['tone']> = { 'best-in-class': 'success', average: 'warning', 'under-performing': 'danger' };
const NPVI_BEST_IN_CLASS = `${Math.round(NPVI_BENCHMARK_LOW * 100)}-${Math.round(NPVI_BENCHMARK_HIGH * 100)}%`;

/** Neutral with no value; else success from `successFrom`, warning from `warningFrom`, danger below. */
function percentTone(percent: number | null, successFrom: number, warningFrom: number): Exclude<KpiCardProps['tone'], 'info'> {
  if (percent === null) return 'neutral';
  if (percent >= successFrom) return 'success';
  if (percent >= warningFrom) return 'warning';
  return 'danger';
}

interface Phase2KpiCardsProps {
  projects: PrismProject[];
  portfolioRevenue: number;
  /** Configured strategic buckets — used for the Pipeline Balance KPI. */
  strategicBuckets?: StrategicBucket[];
  /** Lookback window in years for NPVI. Defaults to portfolioSettings.npviLookbackYears via parent. */
  npviLookbackYears?: number;
}

export function Phase2KpiCards({
  projects,
  portfolioRevenue,
  strategicBuckets = [],
  npviLookbackYears = 5,
}: Phase2KpiCardsProps) {
  const { reviews, hydrated } = useGateReviews();
  const metrics = useMemo(() => {
    const computed = calculateRdMetrics(projects, portfolioRevenue, 0, reviews, todayIso());
    // The on-time rate reads the gate reviews: none until they load.
    return hydrated ? computed : { ...computed, onTimeGateRate: null };
  }, [projects, portfolioRevenue, reviews, hydrated]);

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

  const { killRates, hitRate, onTimeGateRate } = metrics;

  // Each band reads the whole percent the tile shows.
  const shown = (fraction: number | null) => (fraction === null ? null : Math.round(fraction * 100));

  // Early kills are the gates working, so they carry no status; kills once Development starts are
  // flagged above the mark. One test drives the tone, the icon and the hint.
  const lateKills = shown(killRates.inDevelopment);
  const lateKillsOnTrack = lateKills !== null && lateKills <= LATE_KILL_MARK;
  // Over 60% is on track: on a whole percent, 61 and up.
  const onTimeTone = percentTone(shown(onTimeGateRate), 61, 40);
  // A tile that flags its value says what mark it missed (A-29).
  const onTimeHint = {
    success: 'Above the 60% mark (PrismOS convention)',
    warning: 'At or below the 60% mark (PrismOS convention)',
    danger: 'Below the 40% floor (PrismOS convention)',
    neutral: undefined,
  }[onTimeTone];

  // Hit-rate bands: Cooper benchmark "best-in-class >50% meet financial
  // objectives" (Winning at New Products 5th ed.). Below 30% indicates
  // systemic over-optimism; 30-50% acceptable; >50% strong.
  const hitRateTone = percentTone(shown(hitRate), 50, 30);

  // PrismOS convention, not Cooper's: 80+ success, 50-79 warning, below 50 danger.
  const balanceTone = percentTone(balance?.scorePercent ?? null, 80, 50);
  const balanceHint = {
    success: 'At or above the 80% mark (PrismOS convention)',
    warning: 'Below the 80% mark (PrismOS convention)',
    danger: 'Below the 50% floor (PrismOS convention)',
    neutral: undefined,
  }[balanceTone];

  // NPVI bands (IRI/Cooper 2024), shared with the methodology calculator.
  const npviPercent = shown(npvi);
  const npviTone = npviPercent === null ? 'neutral' : NPVI_TONE[npviBand(npviPercent)];

  const projectedNpviPercent = shown(projectedNpvi);
  const projectedNpviTone = projectedNpviPercent === null ? 'neutral' : NPVI_TONE[npviBand(projectedNpviPercent)];

  // TTM has no target to meet (Cooper notes top-quartile firms launch ~40% faster than median, but
  // gives no industry anchor), so it carries no status: neutral, with no icon.
  const ttmTone: KpiCardProps['tone'] = 'neutral';

  // A tile with no data is left out: a dash plus setup text tells the reader nothing.
  // With no project killed, launched or active, there is no kill rate to show.
  const tiles: (KpiCardProps & { key: string })[] = [
    ...(metrics.activeCount + metrics.killedCount + metrics.launchedCount === 0
      ? []
      : [{
          key: 'kill-early',
          title: 'Killed Before Development',
          value: formatPercent(killRates.beforeDevelopment * 100, 0),
          tone: 'neutral' as const,
          citations: CITATIONS.killRate,
          definition: 'The share of all projects killed before Development started.',
        }]),
    ...(lateKills === null
      ? []
      : [{
          key: 'kill-late',
          title: 'Killed in Development or Later',
          value: formatPercent(lateKills, 0),
          tone: lateKillsOnTrack ? ('success' as const) : ('warning' as const),
          hint: lateKillsOnTrack ? `At or below the ${LATE_KILL_MARK}% mark` : `Above the ${LATE_KILL_MARK}% mark`,
          citations: CITATIONS.killRate,
          definition: 'The share of projects that reached Development and were killed there or later.',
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
          definition: 'The share of launched projects whose post-launch review met their targets.',
        }]),
    ...(onTimeGateRate === null
      ? []
      : [{
          key: 'on-time',
          title: 'On-Time Gate Rate',
          value: formatPercent(onTimeGateRate * 100, 0),
          tone: onTimeTone,
          hint: onTimeHint,
          citations: CITATIONS.onTimeGateRate,
          definition: 'The share of gates reached on or before their planned date.',
        }]),
    ...(balance === null
      ? []
      : [{
          key: 'balance',
          title: 'Pipeline Balance',
          value: `${balance.scorePercent}%`,
          tone: balanceTone,
          hint: balanceHint,
          citations: CITATIONS.strategicBuckets,
          definition: "How closely each strategic bucket's share of the spending still ahead matches its target; 100% is every bucket on target.",
        }]),
    ...(npviPercent === null
      ? []
      : [{
          key: 'npvi',
          title: 'NPVI',
          value: formatPercent(npviPercent, 0),
          tone: npviTone,
          hint: `Revenue from products launched in the last ${npviLookbackYears} years (best-in-class: ${NPVI_BEST_IN_CLASS})`,
          citations: CITATIONS.npvi,
          definition: 'The share of annual revenue that comes from products launched within the lookback period.',
        }]),
    ...(projectedNpviPercent === null
      ? []
      : [{
          key: 'projected-npvi',
          title: 'Projected NPVI',
          value: formatPercent(projectedNpviPercent, 0),
          tone: projectedNpviTone,
          hint: `Active projects launching in the next ${npviLookbackYears} years (best-in-class: ${NPVI_BEST_IN_CLASS})`,
          citations: CITATIONS.projectedNpvi,
          definition: 'NPVI as it would be once the projects with a planned launch date have launched.',
        }]),
    ...(ttm.medianActualDays === null
      ? []
      : [{
          key: 'ttm',
          title: 'Median TTM',
          value: `${ttm.medianActualDays}d`,
          tone: ttmTone,
          citations: CITATIONS.ttm,
          definition: 'The median number of days from a project being created to its launch, over launched projects.',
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
