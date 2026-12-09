'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import { generatePortfolioKpis } from '@/lib/portfolio-analytics';
import { formatCurrencyShort } from '@/lib/format-utils';
import { KpiCard } from '@/components/shared/KpiCard';
import { CITATIONS } from '@/components/shared/CitationLink';
import type { GridlockResult } from '@/lib/gridlock';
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
  /** Whole-portfolio capacity check; the Active tile warns only when over capacity. */
  gridlock?: GridlockResult;
}

export function PortfolioKpiCards({ filterType, projects, ideas, kpis: precomputedKpis, gridlock }: PortfolioKpiCardsProps) {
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

  const overCapacity = gridlock !== undefined && gridlock.severity !== 'ok';

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <KpiCard
        title="Active Projects"
        value={kpis.activeProjects}
        tone={!overCapacity ? 'indigo' : gridlock.severity === 'critical' ? 'rose' : 'amber'}
        hint={
          overCapacity ? (
            <span className="flex items-center gap-1 font-medium text-foreground">
              <AlertTriangle className="size-3.5 text-amber-600" aria-hidden="true" />
              Over capacity: {gridlock.activeCount}/{gridlock.threshold} portfolio-wide
            </span>
          ) : undefined
        }
        index={0}
      />
      <KpiCard
        title="Total Pipeline Value"
        value={formatCurrencyShort(kpis.totalPipelineValue)}
        tone="emerald"
        index={1}
        citations={CITATIONS.ecv}
      />
      <KpiCard
        title="Average Ps"
        value={`${kpis.avgPs.toFixed(1)}%`}
        tone="amber"
        index={2}
        citations={CITATIONS.ps}
      />
      <KpiCard
        title="High Risk (Ps < 40%)"
        value={kpis.highRiskCount}
        tone="rose"
        index={3}
      />
      <Link href="/ideas" className="block">
        <KpiCard
          title="Pending Ideas"
          value={kpis.pendingIdeas}
          tone="slate"
          index={4}
        />
      </Link>
    </div>
  );
}
