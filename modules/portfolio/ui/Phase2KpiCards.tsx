'use client';

import { useMemo } from 'react';
import { AVERAGE_HIT_RATE, LATE_KILL_MARK, MIN_CASES, calculateRdMetrics, sharePercent } from '@/modules/portfolio/model/rd-metrics';
import { calculatePortfolioNpvi, launchesWithin, NPVI_TYPICAL, yearlySales } from '@/modules/portfolio/model/npvi';
import { calculateProjectedPortfolioNpvi, plannedLaunches } from '@/modules/portfolio/model/portfolio-projected-npvi';
import { calculatePortfolioTtm, monthsIn } from '@/modules/projects/model';
import { KpiCard } from '@/shared/components/KpiCard';
import type { KpiCardProps } from '@/shared/components/KpiCard';
import { CITATIONS } from '@/shared/components/CitationLink';
import type { PrismProject } from '@/modules/projects/model';
import { calculatePortfolioBalance } from '@/modules/strategy/model';
import type { StrategicBucket } from '@/modules/strategy/model';
import { useGateReviews } from '@/modules/gates/ui/GateConditions';
import { usePostLaunchReviews } from '@/modules/gates/ui/use-post-launch-reviews';
import { formatPercent, NO_VALUE, todayIso } from '@/shared/lib/format-utils';

const NPVI_MARK = `Typical: ${Math.round(NPVI_TYPICAL.low * 100)}-${Math.round(NPVI_TYPICAL.high * 100)}%`;

type Verdict = { tone: KpiCardProps['tone']; mark?: string };
const NO_VERDICT: Verdict = { tone: 'neutral' };

/** "1 launch", "3 launches". */
function cases(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

interface Phase2KpiCardsProps {
  projects: PrismProject[];
  portfolioRevenue: number;
  /** Configured strategic buckets — used for the Pipeline Balance KPI. */
  strategicBuckets: StrategicBucket[];
  /** Lookback window in years for NPVI: portfolioSettings.npviLookbackYears. */
  npviLookbackYears: number;
}

export function Phase2KpiCards({
  projects,
  portfolioRevenue,
  strategicBuckets,
  npviLookbackYears,
}: Phase2KpiCardsProps) {
  const { reviews, hydrated } = useGateReviews();
  const { killRates, hitRate, onTimeGateRate } = useMemo(
    () => calculateRdMetrics(projects, reviews, todayIso()),
    [projects, reviews],
  );
  const balance = useMemo(
    () => calculatePortfolioBalance(projects, strategicBuckets),
    [projects, strategicBuckets],
  );
  const { reviews: launchReviews } = usePostLaunchReviews();
  const npvi = useMemo(
    () => calculatePortfolioNpvi(projects, portfolioRevenue, npviLookbackYears, launchReviews),
    [projects, portfolioRevenue, npviLookbackYears, launchReviews],
  );
  const projectedNpvi = useMemo(
    () => calculateProjectedPortfolioNpvi(projects, portfolioRevenue, npviLookbackYears),
    [projects, portfolioRevenue, npviLookbackYears],
  );
  const launched = useMemo(() => launchesWithin(projects, npviLookbackYears), [projects, npviLookbackYears]);
  const launches = launched.length;
  const recorded = useMemo(() => launched.filter((project) => yearlySales(project, launchReviews, new Date()).recorded).length, [launched, launchReviews]);
  const planned = useMemo(() => plannedLaunches(projects, npviLookbackYears).length, [projects, npviLookbackYears]);
  const ttm = useMemo(() => calculatePortfolioTtm(projects), [projects]);

  // Each tile says what it rests on, and reads its mark on the whole percent it shows. A mark comes
  // from docs/research, and a verdict from at least MIN_CASES cases.
  const early = sharePercent(killRates.beforeDevelopment);

  const late = sharePercent(killRates.inDevelopment);
  let lateVerdict = NO_VERDICT;
  if (late !== null && killRates.inDevelopment.of >= MIN_CASES) {
    lateVerdict =
      late <= LATE_KILL_MARK
        ? { tone: 'success', mark: `At or below the ${LATE_KILL_MARK}% mark` }
        : { tone: 'warning', mark: `Above the ${LATE_KILL_MARK}% mark` };
  }

  const hits = sharePercent(hitRate);
  let hitVerdict = NO_VERDICT;
  if (hits !== null && hitRate.of >= MIN_CASES) {
    hitVerdict =
      hits >= AVERAGE_HIT_RATE
        ? { tone: 'success', mark: `At or above the ${AVERAGE_HIT_RATE}% average` }
        : { tone: 'warning', mark: `Below the ${AVERAGE_HIT_RATE}% average` };
  }

  // The on-time rate reads the gate reviews: none until they load.
  const onTime = hydrated ? sharePercent(onTimeGateRate) : null;

  // The range is for a five-year window, and says what is usual, not what is good.
  const npviVerdict: Verdict = npviLookbackYears === NPVI_TYPICAL.years ? { tone: 'neutral', mark: NPVI_MARK } : NO_VERDICT;
  const npviPercent = npvi === null ? null : Math.round(npvi * 100);
  const projectedPercent = projectedNpvi === null ? null : Math.round(projectedNpvi * 100);

  // A tile with no data is left out: a dash plus setup text tells the reader nothing.
  const tiles: (KpiCardProps & { key: string })[] = [];
  const tile = (key: string, { tone, mark }: Verdict, basis: string, card: Omit<KpiCardProps, 'tone' | 'hint'>) =>
    tiles.push({ key, ...card, tone, hint: [basis, mark].filter(Boolean).join('. ') });

  if (early !== null) {
    tile('kill-early', NO_VERDICT, `${killRates.beforeDevelopment.count} of ${cases(killRates.beforeDevelopment.of, 'project', 'projects')}`, {
      title: 'Killed Before Development',
      value: formatPercent(early, 0),
      citations: CITATIONS.killRate,
      definition: 'The share of all projects killed before Development started. One licensed out or spun out does not count as killed.',
    });
  }
  if (late !== null) {
    tile('kill-late', lateVerdict, `${killRates.inDevelopment.count} of ${cases(killRates.inDevelopment.of, 'project', 'projects')} that reached it`, {
      title: 'Killed in Development or Later',
      value: formatPercent(late, 0),
      citations: CITATIONS.killRate,
      definition: 'The share of projects that reached Development and were killed there or later. One licensed out or spun out does not count as killed.',
    });
  }
  if (hits !== null) {
    tile('hit', hitVerdict, `${hitRate.count} of ${cases(hitRate.of, 'launch', 'launches')}`, {
      title: 'Hit Rate',
      value: formatPercent(hits, 0),
      citations: CITATIONS.hitRate,
      definition: 'The share of launched projects whose post-launch review met their targets.',
    });
  }
  if (onTime !== null) {
    tile('on-time', NO_VERDICT, `${onTimeGateRate.count} of ${cases(onTimeGateRate.of, 'gate', 'gates')}`, {
      title: 'On-Time Gate Rate',
      value: formatPercent(onTime, 0),
      citations: CITATIONS.onTimeGateRate,
      definition: 'The share of gates reached on or before their planned date.',
    });
  }
  if (balance !== null) {
    tile('balance', NO_VERDICT, `${cases(balance.projectCount, 'project', 'projects')} against ${cases(strategicBuckets.length, 'target', 'targets')}`, {
      title: 'Pipeline Balance',
      value: `${balance.scorePercent}%`,
      citations: CITATIONS.strategicBuckets,
      definition: "How closely each strategic bucket's share of the spending still ahead matches its target; 100% is every bucket on target.",
    });
  }
  if (npviPercent !== null) {
    // New products cannot sell more than the whole business: the annual sales in Settings are too low.
    const impossible = npviPercent > 100;
    const salesFrom =
      launches === 0 ? '' : recorded === launches ? '. Sales from post-launch reviews' : recorded === 0 ? '. Sales read from forecast cash flow' : `. Sales from ${recorded} of ${launches} reviews, else forecast cash flow`;
    tile(
      'npvi',
      impossible ? NO_VERDICT : npviVerdict,
      impossible
        ? "New products' sales pass the annual sales in Settings"
        : `${cases(launches, 'launch', 'launches')} in the last ${npviLookbackYears} years${salesFrom}`,
      {
        title: 'NPVI',
        value: impossible ? NO_VALUE : formatPercent(npviPercent, 0),
        citations: CITATIONS.npvi,
        definition: 'The share of annual revenue that comes from products launched within the lookback period.',
      },
    );
  }
  if (projectedPercent !== null) {
    tile(
      'projected-npvi',
      npviVerdict,
      `${cases(planned, 'launch', 'launches')} planned in the next ${npviLookbackYears} years, each weighed by its chance. Sales read from forecast cash flow`,
      {
        title: 'Projected NPVI',
        value: formatPercent(projectedPercent, 0),
        citations: CITATIONS.projectedNpvi,
        definition: 'NPVI as it would be once the projects with a planned launch date have launched.',
      },
    );
  }
  // TTM has no target to meet, so it carries no status.
  if (ttm.medianActualDays !== null) {
    tile('ttm', NO_VERDICT, cases(ttm.completedTtm.length, 'launch', 'launches'), {
      title: 'Months to Market (Median)',
      value: String(monthsIn(ttm.medianActualDays)),
      citations: CITATIONS.ttm,
      definition: "The median time from a project's start to its launch, over launched projects.",
    });
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 print:grid-cols-3 *:break-inside-avoid">
      {tiles.map(({ key, ...tile }, index) => (
        <KpiCard key={key} {...tile} index={index} />
      ))}
    </div>
  );
}
