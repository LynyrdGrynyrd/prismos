'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { generatePortfolioKpis } from '@/lib/portfolio-analytics';
import { formatCurrencyShort } from '@/lib/format-utils';
import { KpiCard } from '@/components/shared/KpiCard';
import type { PrismProject } from '@/types/prism-project';
import type { IdeaModel } from '@/types/idea-model';

interface PortfolioKpiCardsProps {
  filterType?: string | null;
  projects?: PrismProject[];
  ideas?: IdeaModel[];
  kpis?: {
    activeProjects: number;
    totalPipelineValue: number;
    avgPs: number;
    highRiskCount: number;
    pendingIdeas: number;
    aboveThreshold: number;
    belowThreshold: number;
  };
}

export function PortfolioKpiCards({ filterType, projects, ideas, kpis: precomputedKpis }: PortfolioKpiCardsProps) {
  const filteredProjects = useMemo(
    () =>
      filterType
        ? (projects ?? []).filter(
            (p) => p.innovationType.toLowerCase() === filterType.toLowerCase(),
          )
        : (projects ?? []),
    [projects, filterType],
  );

  const kpis =
    precomputedKpis && !filterType
      ? precomputedKpis
      : generatePortfolioKpis(filteredProjects, ideas ?? []);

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
