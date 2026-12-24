'use client';

import dynamic from 'next/dynamic';
import { useMemo, useState, type ReactNode } from 'react';
import { useShallow } from 'zustand/shallow';
import { MixKpiCards } from '@/modules/portfolio/ui/PortfolioKpiCards';
import { Phase2KpiCards } from '@/modules/portfolio/ui/Phase2KpiCards';
import { InnovationTypePieChart } from '@/modules/portfolio/ui/InnovationTypePieChart';
import { PrismStageFunnelChart } from '@/modules/portfolio/ui/PrismStageFunnelChart';
import { ValueRealizationDashboard } from '@/modules/gates/ui/ValueRealizationDashboard';
import { OkrCoverage } from '@/modules/strategy/ui/OkrCoverage';
import { PortfolioBubbleChart } from '@/modules/portfolio/ui/PortfolioBubbleChart';
import { RiskHeatMap } from '@/modules/portfolio/ui/RiskHeatMap';
import { useStore } from '@/composition/store';
import { portfolioAnalytics } from '@/modules/portfolio/model';
import { generatePortfolioKpis } from '@/modules/portfolio/model/portfolio-analytics';
import { InnovationTypeSchema, isProductProject, PROJECT_LANE_LABELS, type InnovationType } from '@/modules/projects/model';
import { FilterChip } from '@/shared/components/FilterChip';
import { SectionErrorBoundary } from '@/shared/components/error-boundary';
import { SectionHeader } from '@/shared/components/SectionHeader';

function PortfolioPanelSkeleton({ heightClass }: { heightClass: string }) {
  return <div className={`${heightClass} animate-pulse rounded-md bg-muted/50`} />;
}

function PortfolioPanel({ title, children }: { title: string; children: ReactNode }) {
  return (
    // A printed card stays whole on its page (A-22). One chart that fails takes its own card down, not the page.
    <div className="min-w-0 rounded-lg border bg-card p-4 break-inside-avoid">
      <SectionHeader title={title} className="mb-4" />
      <SectionErrorBoundary fallbackLabel={title}>{children}</SectionErrorBoundary>
    </div>
  );
}

const StrategicBucketsChart = dynamic(
  () =>
    import('@/modules/strategy/ui/StrategicBucketsChart').then(
      (mod) => mod.StrategicBucketsChart,
    ),
  {
    loading: () => <PortfolioPanelSkeleton heightClass="h-[200px]" />,
  },
);

const EndMarketEcvChart = dynamic(
  () =>
    import('@/modules/portfolio/ui/EndMarketEcvChart').then(
      (mod) => mod.EndMarketEcvChart,
    ),
  {
    loading: () => <PortfolioPanelSkeleton heightClass="h-[300px]" />,
  },
);

const NewnessRiskMatrix = dynamic(
  () =>
    import('@/modules/portfolio/ui/NewnessRiskMatrix').then(
      (mod) => mod.NewnessRiskMatrix,
    ),
  {
    loading: () => <PortfolioPanelSkeleton heightClass="h-[380px]" />,
  },
);

const ProductRoadmapTimeline = dynamic(
  () =>
    import('@/modules/portfolio/ui/ProductRoadmapTimeline').then(
      (mod) => mod.ProductRoadmapTimeline,
    ),
  {
    loading: () => <PortfolioPanelSkeleton heightClass="h-[260px]" />,
  },
);

/**
 * The Portfolio page answers one question: is the mix right. First against the targets the strategy
 * sets, then how the projects spread, by innovation type when a chip is on, then how past projects did.
 * What needs a decision is the dashboard's.
 */
export function PortfolioPageContent() {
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
  // An AI-adoption project has no innovation type, only a hidden stored default (S-12).
  const spread = useMemo(
    () => (typeFilter ? prismProjects.filter((p) => isProductProject(p) && p.innovationType === typeFilter) : prismProjects),
    [prismProjects, typeFilter],
  );
  const types = InnovationTypeSchema.options.filter((type) => prismProjects.some((p) => isProductProject(p) && p.innovationType === type));

  return (
    <div className="flex flex-col gap-6">
      <MixKpiCards kpis={kpis} />

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <PortfolioPanel title="Strategic Buckets">
          <StrategicBucketsChart />
        </PortfolioPanel>
        <PortfolioPanel title="OKR Coverage">
          <OkrCoverage projects={prismProjects} objectives={objectives} />
        </PortfolioPanel>
      </div>

      <div role="group" aria-label="Filter by innovation type" className="flex flex-wrap items-center gap-2 print:hidden">
        <FilterChip active={typeFilter === null} onClick={() => setTypeFilter(null)}>
          All
        </FilterChip>
        {types.map((type) => (
          <FilterChip key={type} active={typeFilter === type} onClick={() => setTypeFilter(typeFilter === type ? null : type)}>
            {PROJECT_LANE_LABELS[type]}
          </FilterChip>
        ))}
      </div>

      <PortfolioPanel title="Portfolio Map">
        <PortfolioBubbleChart projects={spread} />
      </PortfolioPanel>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <PortfolioPanel title="Stage Funnel">
          <PrismStageFunnelChart projects={spread} filterType={typeFilter} />
        </PortfolioPanel>
        <PortfolioPanel title="Innovation Mix">
          <InnovationTypePieChart projects={spread} />
        </PortfolioPanel>
      </div>

      <PortfolioPanel title="Newness / Risk Matrix">
        <NewnessRiskMatrix projects={spread} />
      </PortfolioPanel>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <PortfolioPanel title="End Markets">
          <EndMarketEcvChart projects={spread} />
        </PortfolioPanel>
        <PortfolioPanel title="Risk Heat Map">
          <RiskHeatMap projects={spread} />
        </PortfolioPanel>
      </div>

      <PortfolioPanel title="Product Roadmap Timeline">
        <ProductRoadmapTimeline projects={spread} />
      </PortfolioPanel>

      <section aria-labelledby="track-record">
        <SectionHeader id="track-record" title="Track Record" />
        <Phase2KpiCards
          projects={prismProjects}
          portfolioRevenue={portfolioRevenue}
          strategicBuckets={strategicBuckets}
          npviLookbackYears={npviLookbackYears}
        />
      </section>

      <ValueRealizationDashboard />
    </div>
  );
}
