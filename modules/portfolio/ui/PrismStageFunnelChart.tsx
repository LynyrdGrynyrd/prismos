'use client';

import { memo, useMemo } from 'react';
import type { StageGateStage } from '@/modules/projects/model';
import type { PrismProject } from '@/modules/projects/model';
import { ACTIVE_PROJECT_STATUSES, isActiveProject, isProductProject } from '@/modules/projects/model';
import { activeAiAdoptionCount, aiAdoptionNote } from '@/modules/projects/ui/product-scope';
import { ChartFrame } from '@/shared/components/ChartFrame';
import { BarList } from '@/shared/components/charts/BarList';

/**
 * Stage order matching the Cooper stage-gate process (Discovery → Launch).
 * post-launch excluded from the funnel since those projects are done.
 */
const STAGE_ORDER: StageGateStage[] = [
  'discovery',
  'scoping',
  'business-case',
  'development',
  'testing',
  'launch',
  'post-launch',
];

const STAGE_LABELS: Record<string, string> = {
  discovery: 'Discovery',
  scoping: 'Scoping',
  'business-case': 'Business Case',
  development: 'Development',
  testing: 'Testing',
  launch: 'Launch',
  'post-launch': 'Post-Launch',
};

const AND = new Intl.ListFormat('en', { type: 'conjunction' });

interface PrismStageFunnelChartProps {
  filterType?: string | null;
  projects: PrismProject[];
}

export const PrismStageFunnelChart = memo(function PrismStageFunnelChart({
  filterType,
  projects,
}: PrismStageFunnelChartProps) {
  const { data, headline, notes } = useMemo(() => {
    // Count active product projects (not killed/completed, not AI adoption) per stage, optionally filtered by type
    // An AI-adoption project has no innovation type, so a type filter never takes it in (S-12).
    const ofType = projects.filter(
      (p) => !filterType || (isProductProject(p) && p.innovationType.toLowerCase() === filterType.toLowerCase()),
    );
    const active = ofType.filter((p) => isActiveProject(p) && isProductProject(p));

    const counts = new Map<string, number>();
    for (const stage of STAGE_ORDER) {
      counts.set(stage, 0);
    }
    for (const p of active) {
      counts.set(p.stage, (counts.get(p.stage) ?? 0) + 1);
    }

    // The title names the busiest stage (every one, on a tie) and only those bars
    // leave gray, so the color points at what the title says.
    const most = Math.max(...counts.values());
    const chartData = STAGE_ORDER.map((stage) => {
      const count = counts.get(stage) ?? 0;
      return {
        stage,
        label: STAGE_LABELS[stage] ?? stage,
        count,
        busiest: count > 0 && count === most,
      };
    });

    const total = active.length;
    const busiest = chartData.filter((d) => d.busiest).map((d) => d.label);
    // One project is in its stage, not "most" in it, and a tie at one is "one each" (A-38).
    let hl = most === 1 ? `${total} Active, One Each in ${AND.format(busiest)}` : `${total} Active, Most in ${AND.format(busiest)}`;
    if (total === 0) hl = 'No Active Projects';
    else if (total === 1) hl = `1 Active, in ${busiest[0]}`;

    return { data: chartData, headline: hl, notes: aiAdoptionNote(activeAiAdoptionCount(ofType)) ?? undefined };
  }, [projects, filterType]);

  // Nothing to plot: the title says so, with no empty bars or table.
  if (data.every((d) => d.count === 0)) return <ChartFrame title={headline} notes={notes}>{null}</ChartFrame>;

  return (
    <ChartFrame
      title={headline}
      notes={notes}
      table={{
        columns: [{ label: 'Stage' }, { label: 'Projects', numeric: true }],
        rows: data.map((d) => [d.label, d.count]),
      }}
    >
      <BarList
        label={headline}
        items={data.map((d) => {
          // The type chip and the active statuses go along, so the pipeline lists what the bar counted.
          const query = new URLSearchParams({ stage: d.stage, ...(filterType && { type: filterType.toLowerCase() }) });
          for (const status of ACTIVE_PROJECT_STATUSES) query.append('status', status);
          return {
            key: d.stage,
            label: d.label,
            value: d.count,
            color: d.busiest ? 'var(--viz-emphasis)' : 'var(--viz-context)',
            href: `/pipeline?${query}`,
          };
        })}
      />
    </ChartFrame>
  );
});
