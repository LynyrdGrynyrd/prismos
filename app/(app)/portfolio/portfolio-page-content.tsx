'use client';

import { useMemo } from 'react';
import dynamic from 'next/dynamic';
import { useShallow } from 'zustand/shallow';
import { Phase2KpiCards } from '@/components/dashboard/Phase2KpiCards';
import { ValueRealizationDashboard } from '@/components/post-launch/ValueRealizationDashboard';
import { useStore } from '@/store';
import { calculateBucketAllocation } from '@/lib/portfolio-analytics';

function PortfolioPanelSkeleton({ heightClass }: { heightClass: string }) {
  return <div className={`${heightClass} animate-pulse rounded-md bg-muted/50`} />;
}

const StrategicBucketsChart = dynamic(
  () =>
    import('@/components/portfolio/StrategicBucketsChart').then(
      (mod) => mod.StrategicBucketsChart,
    ),
  {
    loading: () => <PortfolioPanelSkeleton heightClass="h-[200px]" />,
  },
);

const NewnessRiskMatrix = dynamic(
  () =>
    import('@/components/portfolio/NewnessRiskMatrix').then(
      (mod) => mod.NewnessRiskMatrix,
    ),
  {
    loading: () => <PortfolioPanelSkeleton heightClass="h-[380px]" />,
  },
);

const PortfolioBubbleChart = dynamic(
  () =>
    import('@/components/dashboard/PortfolioBubbleChart').then(
      (mod) => mod.PortfolioBubbleChart,
    ),
  {
    loading: () => <PortfolioPanelSkeleton heightClass="h-[440px]" />,
  },
);

const ProductRoadmapTimeline = dynamic(
  () =>
    import('@/components/portfolio/ProductRoadmapTimeline').then(
      (mod) => mod.ProductRoadmapTimeline,
    ),
  {
    loading: () => <PortfolioPanelSkeleton heightClass="h-[260px]" />,
  },
);

export function PortfolioPageContent() {
  const { prismProjects, strategicBuckets, npviLookbackYears, portfolioRevenue } = useStore(
    useShallow((state) => ({
      prismProjects: state.prismProjects,
      strategicBuckets: state.portfolioSettings.strategicBuckets,
      npviLookbackYears: state.portfolioSettings.npviLookbackYears,
      portfolioRevenue: state.portfolioRevenue,
    })),
  );

  const strategicBucketData = useMemo(
    () =>
      calculateBucketAllocation(prismProjects, strategicBuckets).map((bucket) => ({
        name: bucket.bucketName,
        target: bucket.targetPercent,
        actual: Math.round(bucket.actualPercent),
      })),
    [prismProjects, strategicBuckets],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Portfolio</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Risk-return scatter, KPIs, and portfolio health at a glance.
        </p>
      </div>

      <Phase2KpiCards
        projects={prismProjects}
        portfolioRevenue={portfolioRevenue}
        strategicBuckets={strategicBuckets}
        npviLookbackYears={npviLookbackYears}
      />

      <ValueRealizationDashboard />

      <div className="rounded-lg border bg-card p-4">
        <h2 className="mb-2 text-lg font-semibold">Strategic Buckets</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Target vs. actual allocation of active projects by innovation type.
        </p>
        <StrategicBucketsChart data={strategicBucketData} />
      </div>

      <div className="rounded-lg border bg-card p-4">
        <h2 className="mb-2 text-lg font-semibold">Product Roadmap Timeline</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Project bars from creation → projected/actual launch, grouped by innovation type.
        </p>
        <ProductRoadmapTimeline projects={prismProjects} />
      </div>

      <div className="rounded-lg border bg-card p-4">
        <h2 className="mb-2 text-lg font-semibold">Newness / Risk Matrix</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Portfolio risk by technology and market newness. Bubble size = resources remaining.
        </p>
        <NewnessRiskMatrix projects={prismProjects} />
      </div>

      <div className="rounded-lg border bg-card p-4">
        <h2 className="mb-2 text-lg font-semibold">Risk-Return Bubble Chart</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          X = PRISM score, Y = ECV, bubble size = resources remaining. Click a project to view details.
        </p>
        <PortfolioBubbleChart projects={prismProjects} />
      </div>
    </div>
  );
}
