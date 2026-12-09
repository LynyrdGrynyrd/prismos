'use client';

import { useMemo } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Printer } from 'lucide-react';
import { useShallow } from 'zustand/shallow';
import { Button } from '@/shared/ui/button';
import { Phase2KpiCards } from '@/modules/portfolio/ui/Phase2KpiCards';
import { ValueRealizationDashboard } from '@/modules/gates/ui/ValueRealizationDashboard';
import { OkrCoverage } from '@/modules/portfolio/ui/OkrCoverage';
import { useStore } from '@/composition/store';
import { calculateBucketAllocation } from '@/modules/portfolio/model/portfolio-analytics';

function PortfolioPanelSkeleton({ heightClass }: { heightClass: string }) {
  return <div className={`${heightClass} animate-pulse rounded-md bg-muted/50`} />;
}

const StrategicBucketsChart = dynamic(
  () =>
    import('@/modules/portfolio/ui/StrategicBucketsChart').then(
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

  const strategicBucketData = useMemo(
    () =>
      calculateBucketAllocation(prismProjects, strategicBuckets).map((bucket) => ({
        name: bucket.bucketName,
        target: bucket.targetPercent,
        actual: Math.round(bucket.actualPercent),
        ecv: bucket.totalEcv,
      })),
    [prismProjects, strategicBuckets],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Portfolio</h1>
        <Button asChild variant="outline" size="sm">
          <Link href="/portfolio/review">
            <Printer className="mr-1 h-4 w-4" aria-hidden="true" />
            Review pack
          </Link>
        </Button>
      </div>

      <Phase2KpiCards
        projects={prismProjects}
        portfolioRevenue={portfolioRevenue}
        strategicBuckets={strategicBuckets}
        npviLookbackYears={npviLookbackYears}
      />

      <ValueRealizationDashboard />

      <div className="rounded-lg border bg-card p-4">
        <h2 className="mb-4 text-lg font-semibold">Strategic Buckets</h2>
        <StrategicBucketsChart data={strategicBucketData} />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-lg border bg-card p-4">
          <h2 className="mb-4 text-lg font-semibold">End Markets</h2>
          <EndMarketEcvChart projects={prismProjects} />
        </div>
        <div className="rounded-lg border bg-card p-4">
          <h2 className="mb-4 text-lg font-semibold">OKR Coverage</h2>
          <OkrCoverage projects={prismProjects} okrs={okrs ?? []} />
        </div>
      </div>

      <div className="rounded-lg border bg-card p-4">
        <h2 className="mb-4 text-lg font-semibold">Product Roadmap Timeline</h2>
        <ProductRoadmapTimeline projects={prismProjects} />
      </div>

      <div className="rounded-lg border bg-card p-4">
        <h2 className="mb-4 text-lg font-semibold">Newness / Risk Matrix</h2>
        <NewnessRiskMatrix projects={prismProjects} />
      </div>

      <div className="rounded-lg border bg-card p-4">
        <h2 className="mb-4 text-lg font-semibold">Risk-Return Bubble Chart</h2>
        <PortfolioBubbleChart projects={prismProjects} />
      </div>
    </div>
  );
}
