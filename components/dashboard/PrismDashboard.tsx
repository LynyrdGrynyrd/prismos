'use client';

import dynamic from 'next/dynamic';
import { useStore } from '@/store';
import { SectionErrorBoundary } from '@/components/shared/error-boundary';
import { DemoDataBanner } from '@/components/dashboard/DemoDataBanner';
import { EmptyStateActions } from '@/components/tour/EmptyStateActions';
import { PortfolioKpiCards } from '@/components/dashboard/PortfolioKpiCards';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const PrismStageFunnelChart = dynamic(
  () =>
    import('@/components/dashboard/PrismStageFunnelChart').then(
      (m) => m.PrismStageFunnelChart,
    ),
  { ssr: false },
);

const InnovationTypePieChart = dynamic(
  () =>
    import('@/components/dashboard/InnovationTypePieChart').then(
      (m) => m.InnovationTypePieChart,
    ),
  { ssr: false },
);

const PortfolioBubbleChart = dynamic(
  () =>
    import('@/components/dashboard/PortfolioBubbleChart').then(
      (m) => m.PortfolioBubbleChart,
    ),
  { ssr: false },
);

/**
 * PrismOS portfolio dashboard — composed view with KPIs, charts, and demo banner.
 * All data flows from the Zustand store (prismProjects, prismIdeas, prismPortfolio).
 */
export function PrismDashboard() {
  const tourCompleted = useStore((s) => s.tourCompleted);

  return (
    <div className="space-y-6">
      {!tourCompleted && (
        <SectionErrorBoundary fallbackLabel="Welcome Actions">
          <EmptyStateActions />
        </SectionErrorBoundary>
      )}

      <SectionErrorBoundary fallbackLabel="Demo Banner">
        <DemoDataBanner />
      </SectionErrorBoundary>

      <SectionErrorBoundary fallbackLabel="KPI Cards">
        <div id="tour-kpi-cards">
          <PortfolioKpiCards />
        </div>
      </SectionErrorBoundary>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-border/60 shadow-sm">
          <CardHeader>
            <CardTitle>Stage Funnel</CardTitle>
          </CardHeader>
          <CardContent>
            <SectionErrorBoundary fallbackLabel="Stage Funnel Chart">
              <PrismStageFunnelChart />
            </SectionErrorBoundary>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-sm">
          <CardHeader>
            <CardTitle>Innovation Type Allocation</CardTitle>
          </CardHeader>
          <CardContent>
            <SectionErrorBoundary fallbackLabel="Innovation Type Chart">
              <InnovationTypePieChart />
            </SectionErrorBoundary>
          </CardContent>
        </Card>
      </div>

      <Card id="tour-bubble-chart" className="border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle>Portfolio Bubble Chart</CardTitle>
        </CardHeader>
        <CardContent>
          <SectionErrorBoundary fallbackLabel="Portfolio Bubble Chart">
            <PortfolioBubbleChart />
          </SectionErrorBoundary>
        </CardContent>
      </Card>
    </div>
  );
}
