'use client';

import dynamic from 'next/dynamic';
import { SectionErrorBoundary } from '@/components/shared/error-boundary';
import { FundingOverview } from '@/components/dashboard/funding-overview';
import { PortfolioStats } from '@/components/dashboard/portfolio-stats';
import { QuarterlySnapshotPanel } from '@/components/dashboard/quarterly-snapshot-panel';
import { RecentActivity } from '@/components/dashboard/recent-activity';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const StageFunnelChart = dynamic(
  () => import('@/components/dashboard/stage-funnel-chart').then((m) => m.StageFunnelChart),
  { ssr: false },
);

const SectorDistributionChart = dynamic(
  () => import('@/components/dashboard/sector-distribution-chart').then((m) => m.SectorDistributionChart),
  { ssr: false },
);

const DecisionAnalytics = dynamic(
  () => import('@/components/dashboard/decision-analytics').then((m) => m.DecisionAnalytics),
  { ssr: false },
);

const TrlHeatmap = dynamic(
  () => import('@/components/dashboard/trl-heatmap').then((m) => m.TrlHeatmap),
  { ssr: false },
);

export function DashboardChartsSection() {
  return (
    <>
      <SectionErrorBoundary fallbackLabel="Portfolio Stats">
        <PortfolioStats />
      </SectionErrorBoundary>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-border/60 shadow-sm">
          <CardHeader>
            <CardTitle>Projects by Stage</CardTitle>
          </CardHeader>
          <CardContent>
            <SectionErrorBoundary fallbackLabel="Stage Funnel Chart">
              <StageFunnelChart />
            </SectionErrorBoundary>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-sm">
          <CardHeader>
            <CardTitle>Sector Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <SectionErrorBoundary fallbackLabel="Sector Distribution Chart">
              <SectorDistributionChart />
            </SectionErrorBoundary>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-border/60 shadow-sm">
          <CardHeader>
            <CardTitle>TRL Heatmap</CardTitle>
          </CardHeader>
          <CardContent>
            <SectionErrorBoundary fallbackLabel="TRL Heatmap">
              <TrlHeatmap />
            </SectionErrorBoundary>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-sm">
          <CardHeader>
            <CardTitle>Gate Decision Analytics</CardTitle>
          </CardHeader>
          <CardContent>
            <SectionErrorBoundary fallbackLabel="Gate Decision Analytics">
              <DecisionAnalytics />
            </SectionErrorBoundary>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle>Quarterly Snapshot Comparison</CardTitle>
        </CardHeader>
        <CardContent>
          <SectionErrorBoundary fallbackLabel="Quarterly Snapshot">
            <QuarterlySnapshotPanel />
          </SectionErrorBoundary>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <SectionErrorBoundary fallbackLabel="Funding Overview">
          <FundingOverview />
        </SectionErrorBoundary>
        <SectionErrorBoundary fallbackLabel="Recent Activity">
          <RecentActivity />
        </SectionErrorBoundary>
      </div>
    </>
  );
}
