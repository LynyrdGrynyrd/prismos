'use client';

import { useMemo, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/composition/store';
import { generatePortfolioKpis } from '@/modules/portfolio/model/portfolio-analytics';
import { detectGridlock } from '@/modules/portfolio/model/gridlock';
import { SectionErrorBoundary } from '@/shared/components/error-boundary';
import { EmptyStateActions } from '@/modules/onboarding/ui/EmptyStateActions';
import { PortfolioKpiCards } from './PortfolioKpiCards';
import { GateMonitorCard } from '@/modules/gates/ui/GateMonitor';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { SectionHeader } from '@/shared/components/SectionHeader';

const INNOVATION_TYPES = ['Incremental', 'Adjacent', 'Transformational', 'Radical'] as const;
type InnovationType = (typeof INNOVATION_TYPES)[number];

const PrismStageFunnelChart = dynamic(
  () =>
    import('./PrismStageFunnelChart').then(
      (m) => m.PrismStageFunnelChart,
    ),
  { ssr: false },
);

const InnovationTypePieChart = dynamic(
  () =>
    import('./InnovationTypePieChart').then(
      (m) => m.InnovationTypePieChart,
    ),
  { ssr: false },
);

const PortfolioBubbleChart = dynamic(
  () =>
    import('./PortfolioBubbleChart').then(
      (m) => m.PortfolioBubbleChart,
    ),
  { ssr: false },
);

/**
 * PrismOS portfolio dashboard — composed view with KPIs, charts, and demo banner.
 * All data flows from the Zustand store (prismProjects, prismIdeas, prismPortfolio).
 */
export function PrismDashboard({ banner, exploreDemo }: { banner?: ReactNode; exploreDemo?: ReactNode }) {
  const {
    tourCompleted,
    prismProjects,
    prismIdeas,
    gridlockThreshold,
  } = useStore(
    useShallow((state) => ({
      tourCompleted: state.tourCompleted,
      prismProjects: state.prismProjects,
      prismIdeas: state.prismIdeas,
      gridlockThreshold: state.gridlockThreshold,
    })),
  );
  const [typeFilter, setTypeFilter] = useState<InnovationType | null>(null);

  const filteredProjects = useMemo(
    () =>
      typeFilter
        ? prismProjects.filter((project) => project.innovationType === typeFilter.toLowerCase())
        : prismProjects,
    [prismProjects, typeFilter],
  );
  const portfolioKpis = useMemo(
    () => generatePortfolioKpis(filteredProjects, prismIdeas),
    [filteredProjects, prismIdeas],
  );
  const gridlock = useMemo(
    () => detectGridlock(prismProjects, gridlockThreshold ?? 10),
    [prismProjects, gridlockThreshold],
  );

  return (
    <div className="space-y-6">
      {!tourCompleted && (
        <SectionErrorBoundary fallbackLabel="Welcome Actions">
          <EmptyStateActions exploreDemo={exploreDemo} />
        </SectionErrorBoundary>
      )}

      <SectionErrorBoundary fallbackLabel="Demo Banner">{banner}</SectionErrorBoundary>

      {/* Filter bar */}
      <div
        role="group"
        aria-label="Filter by innovation type"
        className="flex flex-wrap items-center gap-2"
      >
        <button
          onClick={() => setTypeFilter(null)}
          className={`rounded-full px-3 py-1 text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring ${
            typeFilter === null
              ? 'bg-foreground text-background'
              : 'bg-muted text-muted-foreground hover:bg-muted/80'
          }`}
          aria-pressed={typeFilter === null}
        >
          All
        </button>
        {INNOVATION_TYPES.filter((type) =>
          prismProjects.some((project) => project.innovationType === type.toLowerCase()),
        ).map((type) => (
          <button
            key={type}
            onClick={() => setTypeFilter(typeFilter === type ? null : type)}
            className={`rounded-full px-3 py-1 text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring ${
              typeFilter === type
                ? 'bg-foreground text-background'
                : 'bg-muted text-muted-foreground hover:bg-muted/80'
            }`}
            aria-pressed={typeFilter === type}
          >
            {type}
          </button>
        ))}
      </div>

      <SectionErrorBoundary fallbackLabel="KPI Cards">
        <div id="tour-kpi-cards">
          <PortfolioKpiCards
            projects={filteredProjects}
            ideas={prismIdeas}
            kpis={portfolioKpis}
            gridlock={gridlock}
          />
        </div>
      </SectionErrorBoundary>

      <SectionErrorBoundary fallbackLabel="Gate Monitor">
        <GateMonitorCard projects={filteredProjects} />
      </SectionErrorBoundary>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-border/60 shadow-sm">
          <CardHeader>
            <SectionHeader title="Stage Funnel" />
          </CardHeader>
          <CardContent>
            <SectionErrorBoundary fallbackLabel="Stage Funnel Chart">
              <PrismStageFunnelChart projects={filteredProjects} filterType={typeFilter} />
            </SectionErrorBoundary>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-sm">
          <CardHeader>
            <SectionHeader title="Innovation Mix" />
          </CardHeader>
          <CardContent>
            <SectionErrorBoundary fallbackLabel="Innovation Type Chart">
              <InnovationTypePieChart projects={filteredProjects} />
            </SectionErrorBoundary>
          </CardContent>
        </Card>
      </div>

      <Card id="tour-bubble-chart" className="border-border/60 shadow-sm">
        <CardHeader>
          <SectionHeader title="Portfolio Map" />
        </CardHeader>
        <CardContent>
          <SectionErrorBoundary fallbackLabel="Portfolio Bubble Chart">
            <PortfolioBubbleChart projects={filteredProjects} />
          </SectionErrorBoundary>
        </CardContent>
      </Card>
    </div>
  );
}
