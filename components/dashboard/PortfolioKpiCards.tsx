'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useStore } from '@/store';
import { generatePortfolioKpis } from '@/lib/portfolio-analytics';
import { formatCurrencyShort } from '@/lib/format-utils';
import { KpiCard } from '@/components/shared/KpiCard';

interface PortfolioKpiCardsProps {
  filterType?: string | null;
}

export function PortfolioKpiCards({ filterType }: PortfolioKpiCardsProps) {
  const prismProjects = useStore((s) => s.prismProjects);
  const prismIdeas = useStore((s) => s.prismIdeas);

  const filteredProjects = useMemo(
    () =>
      filterType
        ? prismProjects.filter(
            (p) => p.innovationType.toLowerCase() === filterType.toLowerCase(),
          )
        : prismProjects,
    [prismProjects, filterType],
  );

  const kpis = useMemo(
    () => generatePortfolioKpis(filteredProjects, prismIdeas),
    [filteredProjects, prismIdeas],
  );

  const portfolioHealth =
    kpis.avgPs > 60 ? 'High' : kpis.avgPs >= 40 ? 'Medium' : 'Low';

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <KpiCard
        title="Active Projects"
        value={kpis.activeProjects}
        tone="indigo"
        hint={`${kpis.aboveThreshold} above Ps threshold, ${kpis.belowThreshold} below`}
        index={0}
      />
      <KpiCard
        title="Total Pipeline Value"
        value={formatCurrencyShort(kpis.totalPipelineValue)}
        tone="emerald"
        hint="Sum of ECV across active projects"
        index={1}
      />
      <KpiCard
        title="Average Ps"
        value={`${kpis.avgPs.toFixed(1)}%`}
        tone="amber"
        hint={`Portfolio health: ${portfolioHealth}`}
        index={2}
      />
      <KpiCard
        title="High Risk"
        value={kpis.highRiskCount}
        tone="rose"
        hint="Ps < 40% — review or kill at next gate"
        index={3}
      />
      <Link href="/ideas" className="block">
        <KpiCard
          title="Pending Ideas"
          value={kpis.pendingIdeas}
          tone="slate"
          hint="Awaiting promotion to pipeline"
          index={4}
        />
      </Link>
    </div>
  );
}
