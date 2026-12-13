'use client';

import Link from 'next/link';
import { generatePortfolioKpis } from '@/modules/portfolio/model/portfolio-analytics';
import { formatCurrencyShort, NO_VALUE } from '@/shared/lib/format-utils';
import { KpiCard } from '@/shared/components/KpiCard';
import { CITATIONS } from '@/shared/components/CitationLink';
import { PS_DISCLAIMER, PS_PRISM_LABEL, formatPs } from '@/modules/prism/model';
import type { GridlockResult } from '@/modules/portfolio/model/gridlock';
import type { PrismProject } from '@/modules/projects/model';
import type { IdeaModel } from '@/modules/ideas/model';
import { aiAdoptionNote } from '@/modules/projects/ui/product-scope';

interface PortfolioKpiCardsProps {
  projects?: PrismProject[];
  ideas?: IdeaModel[];
  kpis?: ReturnType<typeof generatePortfolioKpis>;
  /** Whole-portfolio capacity check; the Active tile warns only when over capacity. */
  gridlock?: GridlockResult;
}

export function PortfolioKpiCards({ projects, ideas, kpis: precomputedKpis, gridlock }: PortfolioKpiCardsProps) {
  const kpis = precomputedKpis ?? generatePortfolioKpis(projects ?? [], ideas ?? []);

  const overCapacity = gridlock !== undefined && gridlock.severity !== 'ok';
  let activeTone: 'slate' | 'amber' | 'rose' = 'slate';
  if (overCapacity) activeTone = gridlock.severity === 'critical' ? 'rose' : 'amber';

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 print:grid-cols-3">
      <KpiCard
        title="Active Projects"
        value={kpis.activeProjects}
        tone={activeTone}
        hint={
          overCapacity ? (
            <span className="font-medium text-foreground">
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
        hint={aiAdoptionNote(kpis.aiAdoptionProjects) ?? undefined}
        index={2}
        citations={[{ ...CITATIONS.ps[0], note: PS_DISCLAIMER }, ...CITATIONS.ps.slice(1)]}
      />
      <KpiCard
        title="High Risk (Ps < 40%)"
        value={kpis.highRiskCount}
        tone="slate"
        index={3}
      />
      <Link href="/ideas" className="block h-full">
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
