'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/store';
import { generatePortfolioKpis } from '@/lib/portfolio-analytics';
import { calculateRdMetrics } from '@/lib/rd-metrics';
import { detectGridlock } from '@/lib/gridlock';
import { isActiveProject } from '@/lib/project-lifecycle';
import { SectionErrorBoundary } from '@/components/shared/error-boundary';
import { DemoDataBanner } from '@/components/dashboard/DemoDataBanner';
import { EmptyStateActions } from '@/components/tour/EmptyStateActions';
import { PortfolioKpiCards } from '@/components/dashboard/PortfolioKpiCards';
import { Phase2KpiCards } from '@/components/dashboard/Phase2KpiCards';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { SectionHeader } from '@/components/shared/SectionHeader';

const INNOVATION_TYPES = ['Incremental', 'Adjacent', 'Transformational'] as const;
type InnovationType = (typeof INNOVATION_TYPES)[number];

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

const TYPE_PILL_COLORS: Record<InnovationType, string> = {
  Incremental: 'bg-gray-500 text-white',
  Adjacent: 'bg-amber-600 text-white',
  Transformational: 'bg-violet-600 text-white',
};

/**
 * PrismOS portfolio dashboard — composed view with KPIs, charts, and demo banner.
 * All data flows from the Zustand store (prismProjects, prismIdeas, prismPortfolio).
 */
export function PrismDashboard() {
  const {
    tourCompleted,
    prismProjects,
    prismIdeas,
    strategicBuckets,
    npviLookbackYears,
    portfolioRevenue,
    gridlockThreshold,
  } = useStore(
    useShallow((state) => ({
      tourCompleted: state.tourCompleted,
      prismProjects: state.prismProjects,
      prismIdeas: state.prismIdeas,
      strategicBuckets: state.portfolioSettings?.strategicBuckets ?? [],
      npviLookbackYears: state.portfolioSettings?.npviLookbackYears ?? 5,
      portfolioRevenue: state.portfolioRevenue,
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
  const phase2Metrics = useMemo(
    () => calculateRdMetrics(prismProjects, portfolioRevenue, 0),
    [prismProjects, portfolioRevenue],
  );
  const gridlock = useMemo(
    () => detectGridlock(prismProjects, gridlockThreshold ?? 10),
    [prismProjects, gridlockThreshold],
  );
  const activeCount = filteredProjects.filter(isActiveProject).length;
  const typeCount = new Set(filteredProjects.map((project) => project.innovationType).filter(Boolean)).size;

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

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-muted-foreground">Filter by type:</span>
        <button
          onClick={() => setTypeFilter(null)}
          className={`rounded-full px-3 py-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            typeFilter === null
              ? 'bg-foreground text-background'
              : 'bg-muted text-muted-foreground hover:bg-muted/80'
          }`}
          aria-pressed={typeFilter === null}
        >
          All
        </button>
        {INNOVATION_TYPES.map((type) => (
          <button
            key={type}
            onClick={() => setTypeFilter(typeFilter === type ? null : type)}
            className={`rounded-full px-3 py-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              typeFilter === type
                ? TYPE_PILL_COLORS[type]
                : 'bg-muted text-muted-foreground hover:bg-muted/80'
            }`}
            aria-pressed={typeFilter === type}
          >
            {type}
          </button>
        ))}
        {typeFilter !== null && (
          <span className="ml-1 text-xs text-muted-foreground italic">
            Showing {typeFilter} projects only
          </span>
        )}
      </div>

      <SectionErrorBoundary fallbackLabel="KPI Cards">
        <div id="tour-kpi-cards">
          <PortfolioKpiCards
            projects={filteredProjects}
            ideas={prismIdeas}
            kpis={portfolioKpis}
          />
        </div>
      </SectionErrorBoundary>

      <SectionErrorBoundary fallbackLabel="Phase 2 KPI Cards">
        <Phase2KpiCards
          projects={prismProjects}
          portfolioRevenue={portfolioRevenue}
          gridlockThreshold={gridlockThreshold}
          strategicBuckets={strategicBuckets}
          npviLookbackYears={npviLookbackYears}
          gridlock={gridlock}
          metrics={phase2Metrics}
        />
      </SectionErrorBoundary>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-border/60 shadow-sm">
          <CardHeader>
            <SectionHeader title="Stage Funnel" badge={`${activeCount} active`} />
          </CardHeader>
          <CardContent>
            <SectionErrorBoundary fallbackLabel="Stage Funnel Chart">
              <PrismStageFunnelChart projects={filteredProjects} />
            </SectionErrorBoundary>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-sm">
          <CardHeader>
            <SectionHeader title="Innovation Mix" badge={`${typeCount} types`} />
          </CardHeader>
          <CardContent>
            <SectionErrorBoundary fallbackLabel="Innovation Type Chart">
              <InnovationTypePieChart
                projects={filteredProjects}
                strategicBuckets={strategicBuckets}
              />
            </SectionErrorBoundary>
          </CardContent>
        </Card>
      </div>

      <Card id="tour-bubble-chart" className="border-border/60 shadow-sm">
        <CardHeader>
          <SectionHeader title="Portfolio Map" badge={`${filteredProjects.length} projects`} />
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
