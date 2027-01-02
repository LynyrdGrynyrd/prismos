'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useShallow } from 'zustand/shallow';
import { MixKpiCards } from '@/modules/portfolio/ui/PortfolioKpiCards';
import { Phase2KpiCards } from '@/modules/portfolio/ui/Phase2KpiCards';
import { InnovationTypePieChart } from '@/modules/portfolio/ui/InnovationTypePieChart';
import { PrismStageFunnelChart } from '@/modules/portfolio/ui/PrismStageFunnelChart';
import { StageRecordPanel } from '@/modules/gates/ui/StageRecordPanel';
import { ValueRealizationDashboard } from '@/modules/gates/ui/ValueRealizationDashboard';
import { OkrCoverage } from '@/modules/strategy/ui/OkrCoverage';
import { PortfolioBubbleChart } from '@/modules/portfolio/ui/PortfolioBubbleChart';
import { RiskHeatMap } from '@/modules/portfolio/ui/RiskHeatMap';
import { useStore } from '@/composition/store';
import { portfolioAnalytics } from '@/modules/portfolio/model';
import { generatePortfolioKpis } from '@/modules/portfolio/model';
import { InnovationTypeSchema, isProductProject, PROJECT_LANE_LABELS, type InnovationType } from '@/modules/projects/model';
import { FilterChip } from '@/shared/components/FilterChip';
import { SectionErrorBoundary } from '@/shared/components/error-boundary';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { Button } from '@/shared/ui/button';
import { formatDate, todayIso } from '@/shared/lib/format-utils';

/** As tall as the sample's chart, so the page moves little when it loads and a link to a section lands on it. */
function PortfolioPanelSkeleton({ heightClass }: { heightClass: string }) {
  return <div className={`${heightClass} animate-pulse rounded-md bg-muted/50`} />;
}

function PortfolioPanel({ title, only, children }: { title: string; only?: string | undefined; children: ReactNode }) {
  return (
    // A printed card stays whole on its page. One chart that fails takes its own card down, not the page.
    <div className="min-w-0 rounded-lg border bg-card p-4 break-inside-avoid">
      <SectionHeader title={title} className={only ? 'mb-1' : 'mb-4'} />
      {/* The chips can be out of view, and never print. */}
      {only && <p className="mb-4 text-xs font-medium">{only} projects only</p>}
      <SectionErrorBoundary fallbackLabel={title}>{children}</SectionErrorBoundary>
    </div>
  );
}

/** The page's three questions, in the order it answers them; each is a link at its top. */
const SECTIONS = {
  decide: 'What to Decide',
  money: 'Where the Money Goes',
  results: 'How We Are Doing',
  history: 'Portfolio History',
} as const;

function PortfolioSection({ id, children }: { id: keyof typeof SECTIONS; children: ReactNode }) {
  return (
    // The target of a link: scroll-mt clears the sticky header, and the focus moves here with the view.
    <section id={id} tabIndex={-1} aria-labelledby={`${id}-title`} className="flex scroll-mt-20 flex-col gap-4 outline-hidden">
      <SectionHeader id={`${id}-title`} title={SECTIONS[id]} className="mb-0 break-after-avoid text-lg print:text-base" />
      {children}
    </section>
  );
}

const PortfolioHistory = dynamic(() => import('@/modules/portfolio/ui/PortfolioHistory').then((m) => m.PortfolioHistory));

const StrategicBucketsChart = dynamic(
  () =>
    import('@/modules/strategy/ui/StrategicBucketsChart').then(
      (mod) => mod.StrategicBucketsChart,
    ),
  {
    loading: () => <PortfolioPanelSkeleton heightClass="h-[310px]" />,
  },
);

const EndMarketEcvChart = dynamic(
  () =>
    import('@/modules/portfolio/ui/EndMarketEcvChart').then(
      (mod) => mod.EndMarketEcvChart,
    ),
  {
    loading: () => <PortfolioPanelSkeleton heightClass="h-[400px]" />,
  },
);

const NewnessRiskMatrix = dynamic(
  () =>
    import('@/modules/portfolio/ui/NewnessRiskMatrix').then(
      (mod) => mod.NewnessRiskMatrix,
    ),
  {
    loading: () => <PortfolioPanelSkeleton heightClass="h-[500px]" />,
  },
);

const ProductRoadmapTimeline = dynamic(
  () =>
    import('@/modules/portfolio/ui/ProductRoadmapTimeline').then(
      (mod) => mod.ProductRoadmapTimeline,
    ),
  {
    loading: () => <PortfolioPanelSkeleton heightClass="h-[500px]" />,
  },
);

/**
 * The Portfolio page answers three questions in order: which projects need a decision and how risky the
 * bets are, whether the money follows the strategy, and how the projects and past launches do. A type
 * chip narrows the charts that show projects one by one or count them; the targets and the record stay
 * on the whole portfolio.
 */
export function PortfolioPageContent() {
  const name = useStore((state) => state.prismPortfolio?.name);
  const { prismProjects, prismIdeas, strategicBuckets, objectives, npviLookbackYears, portfolioRevenue } = useStore(
    useShallow((state) => ({
      prismProjects: state.prismProjects,
      prismIdeas: state.prismIdeas,
      strategicBuckets: state.portfolioSettings.strategicBuckets,
      objectives: state.objectives,
      npviLookbackYears: state.portfolioSettings.npviLookbackYears,
      portfolioRevenue: portfolioAnalytics(state.portfolioSettings).portfolioRevenue,
    })),
  );
  const kpis = useMemo(() => generatePortfolioKpis(prismProjects, prismIdeas), [prismProjects, prismIdeas]);

  const [typeFilter, setTypeFilter] = useState<InnovationType | null>(null);
  // An AI-adoption project has no innovation type, only a hidden stored default.
  const spread = useMemo(
    () => (typeFilter ? prismProjects.filter((p) => isProductProject(p) && p.innovationType === typeFilter) : prismProjects),
    [prismProjects, typeFilter],
  );
  const types = InnovationTypeSchema.options.filter((type) => prismProjects.some((p) => isProductProject(p) && p.innovationType === type));

  // The sections come after the data has loaded, too late for the browser to scroll to a link's target.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id !== '') document.getElementById(id)?.scrollIntoView({ block: 'start' });
  }, []);

  const only = typeFilter ? PROJECT_LANE_LABELS[typeFilter] : undefined;

  return (
    <div className="flex flex-col gap-6 wrap-anywhere">
      {name && <p className="text-sm font-medium text-muted-foreground print:hidden">{name}</p>}
      <p className="hidden text-sm font-medium print:block">{[name, formatDate(todayIso())].filter(Boolean).join(' · ')}</p>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 print:hidden">
        <nav aria-label="On this page" className="flex flex-wrap gap-2">
          {Object.entries(SECTIONS).map(([id, title]) => (
            <Button key={id} asChild variant="secondary" size="sm">
              <a href={`#${id}`}>{title}</a>
            </Button>
          ))}
        </nav>
        <div role="group" aria-label="Filter by innovation type" className="flex flex-wrap items-center gap-2">
          <FilterChip active={typeFilter === null} onClick={() => setTypeFilter(null)}>
            All
          </FilterChip>
          {types.map((type) => (
            <FilterChip key={type} active={typeFilter === type} onClick={() => setTypeFilter(typeFilter === type ? null : type)}>
              {PROJECT_LANE_LABELS[type]}
            </FilterChip>
          ))}
        </div>
      </div>

      <PortfolioSection id="decide">
        <PortfolioPanel title="Portfolio Map" only={only}>
          <PortfolioBubbleChart projects={spread} />
        </PortfolioPanel>
        <div className="grid items-start gap-4 xl:grid-cols-2">
          <PortfolioPanel title="Newness / Risk Matrix" only={only}>
            <NewnessRiskMatrix projects={spread} />
          </PortfolioPanel>
          <div className="flex min-w-0 flex-col gap-4">
            <PortfolioPanel title="Risk Heat Map" only={only}>
              <RiskHeatMap projects={spread} />
            </PortfolioPanel>
            <PortfolioPanel title="Innovation Mix" only={only}>
              <InnovationTypePieChart projects={spread} />
            </PortfolioPanel>
          </div>
        </div>
      </PortfolioSection>

      <PortfolioSection id="money">
        <MixKpiCards kpis={kpis} />
        <div className="grid items-start gap-4 xl:grid-cols-2">
          <PortfolioPanel title="Strategic Buckets">
            <StrategicBucketsChart />
          </PortfolioPanel>
          <PortfolioPanel title="End Markets" only={only}>
            <EndMarketEcvChart projects={spread} />
          </PortfolioPanel>
        </div>
      </PortfolioSection>

      <PortfolioSection id="results">
        <div className="grid items-start gap-4 xl:grid-cols-2">
          <PortfolioPanel title="Stage Funnel" only={only}>
            <PrismStageFunnelChart projects={spread} filterType={typeFilter} />
          </PortfolioPanel>
          <PortfolioPanel title="OKR Coverage">
            <OkrCoverage projects={prismProjects} objectives={objectives} />
          </PortfolioPanel>
        </div>
        <PortfolioPanel title="Product Roadmap Timeline" only={only}>
          <ProductRoadmapTimeline projects={spread} />
        </PortfolioPanel>
        <section aria-labelledby="track-record">
          <SectionHeader id="track-record" title="Track Record" className="scroll-mt-20 break-after-avoid" />
          <Phase2KpiCards
            projects={prismProjects}
            portfolioRevenue={portfolioRevenue}
            strategicBuckets={strategicBuckets}
            npviLookbackYears={npviLookbackYears}
          />
        </section>
        <StageRecordPanel />
        <ValueRealizationDashboard />
      </PortfolioSection>
      <section aria-label={SECTIONS.history} id="history" tabIndex={-1} className="min-w-0 scroll-mt-20">
        <PortfolioHistory />
      </section>
    </div>
  );
}
