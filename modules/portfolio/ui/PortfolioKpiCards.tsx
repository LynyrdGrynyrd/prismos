'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import { generatePortfolioKpis } from '@/modules/portfolio/model/portfolio-analytics';
import { formatCurrencyShort, NO_VALUE } from '@/shared/lib/format-utils';
import { KpiCard } from '@/shared/components/KpiCard';
import { CITATIONS } from '@/shared/components/CitationLink';
import { PS_DISCLAIMER, PS_PRISM_LABEL, formatPs } from '@/modules/prism/model';
import type { GridlockResult } from '@/modules/portfolio/model/gridlock';
import type { PrismProject } from '@/modules/projects/model';
import type { IdeaModel } from '@/modules/ideas/model';

interface PortfolioKpiCardsProps {
  filterType?: string | null;
  projects?: PrismProject[];
  ideas?: IdeaModel[];
  kpis?: {
    activeProjects: number;
    totalPipelineValue: number;
    avgPs: number | null;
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
        tone={!overCapacity ? 'slate' : gridlock.severity === 'critical' ? 'rose' : 'amber'}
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
        tone="slate"
        index={1}
        citations={CITATIONS.ecv}
      />
      <KpiCard
        title={`Average ${PS_PRISM_LABEL}`}
        value={kpis.avgPs === null ? NO_VALUE : formatPs(kpis.avgPs)}
        tone="slate"
        index={2}
        citations={[{ ...CITATIONS.ps[0], note: PS_DISCLAIMER }, CITATIONS.ps[1]]}
      />
      <KpiCard
        title="High Risk (Ps < 40%)"
        value={kpis.highRiskCount}
        tone="slate"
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
