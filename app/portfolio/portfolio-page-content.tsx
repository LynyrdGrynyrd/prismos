'use client';

import { PortfolioKpiCards } from '@/components/dashboard/PortfolioKpiCards';
import { PortfolioBubbleChart } from '@/components/dashboard/PortfolioBubbleChart';
import { StrategicBucketsChart } from '@/components/portfolio/StrategicBucketsChart';
import { NewnessRiskMatrix } from '@/components/portfolio/NewnessRiskMatrix';

export function PortfolioPageContent() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Portfolio</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Risk-return scatter, KPIs, and portfolio health at a glance.
        </p>
      </div>

      <PortfolioKpiCards />

      <div className="rounded-lg border bg-card p-4">
        <h2 className="mb-2 text-lg font-semibold">Strategic Buckets</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Target vs. actual allocation of active projects by innovation type.
        </p>
        <StrategicBucketsChart />
      </div>

      <div className="rounded-lg border bg-card p-4">
        <h2 className="mb-2 text-lg font-semibold">Newness / Risk Matrix</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Portfolio risk by technology and market newness. Bubble size = resources remaining.
        </p>
        <NewnessRiskMatrix />
      </div>

      <div className="rounded-lg border bg-card p-4">
        <h2 className="mb-2 text-lg font-semibold">Risk-Return Bubble Chart</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          X = PRISM score, Y = ECV, bubble size = resources remaining. Click a project to view details.
        </p>
        <PortfolioBubbleChart />
      </div>
    </div>
  );
}
