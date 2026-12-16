'use client';

import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';
import { useShallow } from 'zustand/shallow';
import { Phase2KpiCards } from '@/modules/portfolio/ui/Phase2KpiCards';
import { ValueRealizationDashboard } from '@/modules/gates/ui/ValueRealizationDashboard';
import { OkrCoverage } from '@/modules/strategy/ui/OkrCoverage';
import { PortfolioBubbleChart } from '@/modules/portfolio/ui/PortfolioBubbleChart';
import { RiskHeatMap } from '@/modules/portfolio/ui/RiskHeatMap';
import { TopRisks } from '@/modules/portfolio/ui/TopRisks';
import { useStore } from '@/composition/store';
import { portfolioAnalytics } from '@/modules/portfolio/model';
import { SectionHeader } from '@/shared/components/SectionHeader';

function PortfolioPanelSkeleton({ heightClass }: { heightClass: string }) {
  return <div className={`${heightClass} animate-pulse rounded-md bg-muted/50`} />;
}

function PortfolioPanel({ title, children }: { title: string; children: ReactNode }) {
  return (
    // A printed card stays whole on its page, as the dashboard's do (A-22).
    <div className="rounded-lg border bg-card p-4 break-inside-avoid">
      <SectionHeader title={title} className="mb-4" />
      {children}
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

export function PortfolioPageContent() {
  const { prismProjects, strategicBuckets, objectives, npviLookbackYears, portfolioRevenue } = useStore(
    useShallow((state) => ({
      prismProjects: state.prismProjects,
      strategicBuckets: state.portfolioSettings.strategicBuckets,
      objectives: state.objectives,
      npviLookbackYears: state.portfolioSettings.npviLookbackYears,
      portfolioRevenue: portfolioAnalytics(state.portfolioSettings).portfolioRevenue,
    })),
  );

  return (
    <div className="space-y-6">
      <Phase2KpiCards
        projects={prismProjects}
        portfolioRevenue={portfolioRevenue}
        strategicBuckets={strategicBuckets}
        npviLookbackYears={npviLookbackYears}
      />

      <ValueRealizationDashboard />

      <PortfolioPanel title="Strategic Buckets">
        <StrategicBucketsChart />
      </PortfolioPanel>

      <div className="grid gap-6 xl:grid-cols-2">
        <PortfolioPanel title="End Markets">
          <EndMarketEcvChart projects={prismProjects} />
        </PortfolioPanel>
        <PortfolioPanel title="OKR Coverage">
          <OkrCoverage projects={prismProjects} objectives={objectives} />
        </PortfolioPanel>
      </div>

      <PortfolioPanel title="Product Roadmap Timeline">
        <ProductRoadmapTimeline projects={prismProjects} />
      </PortfolioPanel>

      <PortfolioPanel title="Newness / Risk Matrix">
        <NewnessRiskMatrix projects={prismProjects} />
      </PortfolioPanel>

      <div className="grid gap-6 xl:grid-cols-2">
        <PortfolioPanel title="Risk Heat Map">
          <RiskHeatMap projects={prismProjects} />
        </PortfolioPanel>
        <PortfolioPanel title="Top Risks">
          <TopRisks projects={prismProjects} />
        </PortfolioPanel>
      </div>

      <PortfolioPanel title="Portfolio Map">
        <PortfolioBubbleChart projects={prismProjects} />
      </PortfolioPanel>
    </div>
  );
}
