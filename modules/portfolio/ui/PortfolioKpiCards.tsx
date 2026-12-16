'use client';

import Link from 'next/link';
import type { generatePortfolioKpis } from '@/modules/portfolio/model/portfolio-analytics';
import { formatCurrencyShort, NO_VALUE } from '@/shared/lib/format-utils';
import { KpiCard } from '@/shared/components/KpiCard';
import { CITATIONS } from '@/shared/components/CitationLink';
import { PS_DISCLAIMER, PS_PRISM_LABEL, formatPs } from '@/modules/prism/model';
import type { GridlockResult } from '@/modules/portfolio/model/gridlock';
import { aiAdoptionNote } from '@/modules/projects/ui/product-scope';

interface PortfolioKpiCardsProps {
  kpis: ReturnType<typeof generatePortfolioKpis>;
  /** Whole-portfolio capacity check; the Active tile warns only when over capacity. */
  gridlock?: GridlockResult;
}

export function PortfolioKpiCards({ kpis, gridlock }: PortfolioKpiCardsProps) {

  const overCapacity = gridlock !== undefined && gridlock.severity !== 'ok';
  let activeTone: 'neutral' | 'warning' | 'danger' = 'neutral';
  if (overCapacity) activeTone = gridlock.severity === 'critical' ? 'danger' : 'warning';

  return (
    // Two across on a phone too: one column ran taller than the screen, so the tour's first step had
    // no side to sit beside the cards it describes (A-36).
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5 print:grid-cols-3">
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
        tone="neutral"
        index={1}
        citations={CITATIONS.ecv}
        definition="The active projects' expected commercial value (ECV) added up: each project's payoff weighted by its chance of success, less the spending still ahead."
      />
      <KpiCard
        title={`Average ${PS_PRISM_LABEL}`}
        value={kpis.avgPs === null ? NO_VALUE : formatPs(kpis.avgPs)}
        tone="neutral"
        hint={aiAdoptionNote(kpis.aiAdoptionProjects) ?? undefined}
        index={2}
        citations={[{ ...CITATIONS.ps[0], note: PS_DISCLAIMER }, ...CITATIONS.ps.slice(1)]}
        definition="The mean chance of commercial success that PRISM estimates from each fully scored project's score."
      />
      <KpiCard
        title="High Risk (Ps < 40%)"
        value={kpis.highRiskCount}
        tone="neutral"
        index={3}
      />
      <Link href="/ideas" className="block h-full">
        <KpiCard
          title="Pending Ideas"
          value={kpis.pendingIdeas}
          tone="neutral"
          index={4}
        />
      </Link>
    </div>
  );
}
