'use client';

import dynamic from 'next/dynamic';
import { useShallow } from 'zustand/shallow';
import { Phase2KpiCards } from '@/modules/portfolio/ui/Phase2KpiCards';
import { ValueRealizationDashboard } from '@/modules/gates/ui/ValueRealizationDashboard';
import { OkrCoverage } from '@/modules/strategy/ui/OkrCoverage';
import { useStore } from '@/composition/store';
import { SectionHeader } from '@/shared/components/SectionHeader';

function PortfolioPanelSkeleton({ heightClass }: { heightClass: string }) {
  return <div className={`${heightClass} animate-pulse rounded-md bg-muted/50`} />;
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

const PortfolioBubbleChart = dynamic(
  () =>
    import('@/modules/portfolio/ui/PortfolioBubbleChart').then(
      (mod) => mod.PortfolioBubbleChart,
    ),
  {
    loading: () => <PortfolioPanelSkeleton heightClass="h-[440px]" />,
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
  const { prismProjects, strategicBuckets, okrs, npviLookbackYears, portfolioRevenue } = useStore(
    useShallow((state) => ({
      prismProjects: state.prismProjects,
      strategicBuckets: state.portfolioSettings.strategicBuckets,
      okrs: state.portfolioSettings.okrs,
      npviLookbackYears: state.portfolioSettings.npviLookbackYears,
      portfolioRevenue: state.portfolioRevenue,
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

      <div className="rounded-lg border bg-card p-4">
        <SectionHeader title="Strategic Buckets" className="mb-4" />
        <StrategicBucketsChart />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-lg border bg-card p-4">
          <SectionHeader title="End Markets" className="mb-4" />
          <EndMarketEcvChart projects={prismProjects} />
        </div>
        <div className="rounded-lg border bg-card p-4">
          <SectionHeader title="OKR Coverage" className="mb-4" />
          <OkrCoverage projects={prismProjects} okrs={okrs ?? []} />
        </div>
      </div>

      <div className="rounded-lg border bg-card p-4">
        <SectionHeader title="Product Roadmap Timeline" className="mb-4" />
        <ProductRoadmapTimeline projects={prismProjects} />
      </div>

      <div className="rounded-lg border bg-card p-4">
        <SectionHeader title="Newness / Risk Matrix" className="mb-4" />
        <NewnessRiskMatrix projects={prismProjects} />
      </div>

      <div className="rounded-lg border bg-card p-4">
        <SectionHeader title="Portfolio Map" className="mb-4" />
        <PortfolioBubbleChart projects={prismProjects} />
      </div>
    </div>
  );
}
