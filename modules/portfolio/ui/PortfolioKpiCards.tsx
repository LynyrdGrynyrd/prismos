'use client';

import Link from 'next/link';
import type { generatePortfolioKpis } from '@/modules/portfolio/model/portfolio-analytics';
import { ACTIVE_PROJECT_STATUSES } from '@/modules/projects/model';
import { formatCurrencyShort, NO_VALUE } from '@/shared/lib/format-utils';
import { KpiCard, type KpiCardProps } from '@/shared/components/KpiCard';
import { CITATIONS } from '@/shared/components/CitationLink';
import { PS_DISCLAIMER, PS_PRISM_LABEL, formatPs } from '@/modules/prism/model';
import type { GridlockResult } from '@/modules/portfolio/model/gridlock';
import { aiAdoptionNote } from '@/modules/projects/ui/product-scope';

type Kpis = ReturnType<typeof generatePortfolioKpis>;

const pipelineOf = (statuses: readonly string[]) => `/pipeline?${new URLSearchParams(statuses.map((status) => ['status', status]))}`;

/** The dashboard's counts of what waits for someone, each a link to where it is decided. */
export function AttentionKpiCards({ kpis, gridlock }: { kpis: Kpis; gridlock: GridlockResult }) {
  const overCapacity = gridlock.severity !== 'ok';
  let activeTone: KpiCardProps['tone'] = 'neutral';
  if (overCapacity) activeTone = gridlock.severity === 'critical' ? 'danger' : 'warning';

  const tiles: (Pick<KpiCardProps, 'title' | 'value'> & Partial<KpiCardProps> & { href: string })[] = [
    {
      title: 'Open Projects',
      value: kpis.activeProjects,
      tone: activeTone,
      hint: overCapacity && (
        <span className="font-medium text-foreground">
          Over capacity: {gridlock.activeCount}/{gridlock.threshold} portfolio-wide
        </span>
      ),
      href: pipelineOf(ACTIVE_PROJECT_STATUSES),
    },
    { title: 'Red Flags', value: kpis.redFlags, href: pipelineOf(['red-flag']) },
    { title: 'On Hold', value: kpis.onHold, href: pipelineOf(['on-hold']) },
    { title: 'Pending Ideas', value: kpis.pendingIdeas, href: '/ideas' },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 print:grid-cols-4">
      {tiles.map(({ href, tone = 'neutral', ...tile }, index) => (
        <Link key={tile.title} href={href} prefetch={false} className="block h-full rounded-xl focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
          <KpiCard {...tile} tone={tone} index={index} />
        </Link>
      ))}
    </div>
  );
}

/** What the active portfolio is worth and how likely it is, on the Portfolio page. */
export function MixKpiCards({ kpis }: { kpis: Kpis }) {
  const scored = `${kpis.scoredProjects} scored ${kpis.scoredProjects === 1 ? 'project' : 'projects'}`;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <KpiCard
        title="Total Pipeline Value"
        value={formatCurrencyShort(kpis.totalPipelineValue)}
        tone="neutral"
        hint={`${kpis.valuedProjects} of ${kpis.activeProjects} open projects have an ECV${kpis.unranked.projects > 0 ? `, ${kpis.unranked.projects} of them unranked (${formatCurrencyShort(kpis.unranked.value)})` : ''}`}
        index={0}
        citations={CITATIONS.ecv}
        definition="The open projects' expected commercial value (ECV) added up: each project's payoff weighted by its chance of success, less the spending still ahead."
      />
      <KpiCard
        title={`Average ${PS_PRISM_LABEL}`}
        value={kpis.avgPs === null ? NO_VALUE : formatPs(kpis.avgPs)}
        tone="neutral"
        hint={[`${scored}.`, aiAdoptionNote(kpis.aiAdoptionProjects)].filter(Boolean).join(' ')}
        index={1}
        citations={[{ ...CITATIONS.ps[0], note: PS_DISCLAIMER }, ...CITATIONS.ps.slice(1)]}
        definition="The mean chance of success, technical and commercial, that PRISM estimates from each fully scored project's score."
      />
      <KpiCard title="Ps Under 40%" value={kpis.lowPsCount} tone="neutral" hint={`Of ${scored}`} index={2} />
    </div>
  );
}
