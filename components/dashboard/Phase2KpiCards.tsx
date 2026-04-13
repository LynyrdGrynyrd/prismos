'use client';

import { useMemo } from 'react';
import { calculateRdMetrics } from '@/lib/rd-metrics';
import { detectGridlock } from '@/lib/gridlock';
import { KpiCard } from '@/components/shared/KpiCard';
import type { KpiCardProps } from '@/components/shared/KpiCard';
import type { GridlockResult } from '@/lib/gridlock';
import type { RdMetrics } from '@/types/rd-metrics';
import type { PrismProject } from '@/types/prism-project';

interface Phase2KpiCardsProps {
  projects: PrismProject[];
  portfolioRevenue: number;
  gridlockThreshold: number;
  gridlock?: GridlockResult;
  metrics?: RdMetrics;
}

export function Phase2KpiCards({
  projects,
  portfolioRevenue,
  gridlockThreshold,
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

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <KpiCard
        title="Pipeline Health"
        value={`${gridlock.activeCount}/${gridlock.threshold}`}
        tone={gridlockTone}
        hint={gridlock.message}
        index={0}
      />
      <KpiCard
        title="Kill Rate"
        value={`${(killRate * 100).toFixed(0)}%`}
        tone={killRateTone}
        hint="Cooper benchmark: 30-50% kill rate is healthy"
        index={1}
      />
      <KpiCard
        title="Hit Rate"
        value={hitRate === null ? '—' : `${(hitRate * 100).toFixed(0)}%`}
        tone="emerald"
        hint="Projects meeting financial objectives"
        index={2}
      />
      <KpiCard
        title="On-Time Gate Rate"
        value={onTimeGateRate === null ? '—' : `${(onTimeGateRate * 100).toFixed(0)}%`}
        tone={onTimeTone}
        hint="Gates reached on schedule"
        index={3}
      />
    </div>
  );
}
