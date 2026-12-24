'use client';

import { memo, useMemo } from 'react';
import { InnovationTypeSchema, type InnovationType, type PrismProject } from '@/modules/projects/model';
import { ACTIVE_PROJECT_STATUSES, isActiveProject, isProductProject } from '@/modules/projects/model';
import { activeAiAdoptionCount, aiAdoptionNote } from '@/modules/projects/ui/product-scope';
import { INNOVATION_TYPE_COLOR } from '@/modules/projects/ui/chart-colors';
import { ChartFrame } from '@/shared/components/ChartFrame';
import { BarList } from '@/shared/components/charts/BarList';
import { wholePercents } from '@/shared/lib/whole-percents';

const AND = new Intl.ListFormat('en', { type: 'conjunction' });

interface BarEntry {
  type: InnovationType;
  name: string;
  value: number;
  /** Share of active projects, the one number at the bar end. */
  label: string;
  fill: string;
}

interface InnovationTypePieChartProps {
  projects: PrismProject[];
}

export const InnovationTypePieChart = memo(function InnovationTypePieChart({
  projects,
}: InnovationTypePieChartProps) {
  // Bar length and label are both project counts. The bars once came from the
  // strategic buckets, whose percentage is a share of money, not of projects, and
  // which may have no Radical bucket, so labels disagreed with lengths and radical
  // projects vanished.
  const bars = useMemo((): BarEntry[] => {
    const active = projects.filter((p) => isActiveProject(p) && isProductProject(p));
    const counts = InnovationTypeSchema.options.map((type) => active.filter((p) => p.innovationType === type).length);
    const shares = wholePercents(counts);
    return InnovationTypeSchema.options.flatMap((type, i) => {
      const count = counts[i]!;
      if (count === 0) return [];
      const name = type.charAt(0).toUpperCase() + type.slice(1);
      return [{ type, name, value: count, label: `${shares[i]}%`, fill: INNOVATION_TYPE_COLOR[type].fill }];
    });
  }, [projects]);

  const totalProjects = bars.reduce((s, b) => s + b.value, 0);
  const most = Math.max(0, ...bars.map((b) => b.value));
  const leaders = bars.filter((b) => b.value === most).map((b) => b.name);
  let title = `${leaders[0]} Leads: ${most} of ${totalProjects} Projects`;
  if (totalProjects === 0) title = 'No Active Projects by Type';
  // One type has them all: it does not lead "1 of 1 Projects" (A-38).
  else if (bars.length === 1) title = totalProjects === 1 ? `The One Project Is ${leaders[0]}` : `All ${totalProjects} Projects Are ${leaders[0]}`;
  else if (leaders.length > 1) title = `${AND.format(leaders)} Tie at ${most} ${most === 1 ? 'Project' : 'Projects'} Each`;

  const notes = aiAdoptionNote(activeAiAdoptionCount(projects)) ?? undefined;

  // Nothing to plot: the title says so, with no empty axes or table.
  if (totalProjects === 0) return <ChartFrame title={title} notes={notes}>{null}</ChartFrame>;

  return (
    <ChartFrame
      title={title}
      notes={notes}
      table={{
        columns: [{ label: 'Type' }, { label: 'Projects', numeric: true }, { label: 'Share', numeric: true }],
        rows: bars.map((b) => [b.name, b.value, b.label]),
      }}
    >
      <BarList
        label={title}
        items={bars.map((b) => {
          // The active statuses go along, so the pipeline lists what the bar counted.
          const query = new URLSearchParams({ type: b.type });
          for (const status of ACTIVE_PROJECT_STATUSES) query.append('status', status);
          return { key: b.type, label: b.name, value: b.value, valueLabel: b.label, color: b.fill, href: `/pipeline?${query}` };
        })}
      />
    </ChartFrame>
  );
});
