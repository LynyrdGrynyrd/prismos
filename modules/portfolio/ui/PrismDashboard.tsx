'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/composition/store';
import { generatePortfolioKpis } from '@/modules/portfolio/model/portfolio-analytics';
import { isProductProject } from '@/modules/projects/model';
import { detectGridlock } from '@/modules/portfolio/model/gridlock';
import { FilterChip } from '@/shared/components/FilterChip';
import { portfolioAnalytics } from '@/modules/portfolio/model/prism-portfolio';
import { SectionErrorBoundary } from '@/shared/components/error-boundary';
import { PortfolioKpiCards } from './PortfolioKpiCards';
import { GateMonitorCard } from '@/modules/gates/ui/GateMonitor';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { SectionHeader } from '@/shared/components/SectionHeader';
// Plain HTML and SVG charts: they draw with the page, with no chart chunk to wait for (U-31).
import { PrismStageFunnelChart } from './PrismStageFunnelChart';
import { InnovationTypePieChart } from './InnovationTypePieChart';
import { PortfolioBubbleChart } from './PortfolioBubbleChart';

const INNOVATION_TYPES = ['Incremental', 'Adjacent', 'Transformational', 'Radical'] as const;
type InnovationType = (typeof INNOVATION_TYPES)[number];

/**
 * PrismOS portfolio dashboard — composed view with KPIs, charts, and demo banner.
 * All data flows from the Zustand store (prismProjects, prismIdeas, prismPortfolio).
 */
export function PrismDashboard({ banner }: { banner?: ReactNode }) {
  const {
    prismProjects,
    prismIdeas,
    gridlockThreshold,
  } = useStore(
    useShallow((state) => ({
      prismProjects: state.prismProjects,
      prismIdeas: state.prismIdeas,
      gridlockThreshold: portfolioAnalytics(state.portfolioSettings).gridlockThreshold,
    })),
  );
  const [typeFilter, setTypeFilter] = useState<InnovationType | null>(null);

  const filteredProjects = useMemo(
    () =>
      // An AI-adoption project has no innovation type, only a hidden stored default (S-12).
      typeFilter
        ? prismProjects.filter((project) => isProductProject(project) && project.innovationType === typeFilter.toLowerCase())
        : prismProjects,
    [prismProjects, typeFilter],
  );
  const portfolioKpis = useMemo(
    () => generatePortfolioKpis(filteredProjects, prismIdeas),
    [filteredProjects, prismIdeas],
  );
  const gridlock = useMemo(
    () => detectGridlock(prismProjects, gridlockThreshold),
    [prismProjects, gridlockThreshold],
  );

  return (
    <div className="space-y-6">
      <SectionErrorBoundary fallbackLabel="First-Visit Strip">{banner}</SectionErrorBoundary>

      {/* Filter bar */}
      <div
        role="group"
        aria-label="Filter by innovation type"
        className="flex flex-wrap items-center gap-2 print:hidden"
      >
        <FilterChip active={typeFilter === null} onClick={() => setTypeFilter(null)}>
          All
        </FilterChip>
        {INNOVATION_TYPES.filter((type) =>
          prismProjects.some((project) => isProductProject(project) && project.innovationType === type.toLowerCase()),
        ).map((type) => (
          <FilterChip key={type} active={typeFilter === type} onClick={() => setTypeFilter(typeFilter === type ? null : type)}>
            {type}
          </FilterChip>
        ))}
      </div>

      <SectionErrorBoundary fallbackLabel="KPI Cards">
        {/* scroll-mt clears the sticky header when the tour scrolls the cards to the top (A-36). */}
        <div id="tour-kpi-cards" className="scroll-mt-16">
          <PortfolioKpiCards kpis={portfolioKpis} gridlock={gridlock} />
        </div>
      </SectionErrorBoundary>

      <SectionErrorBoundary fallbackLabel="Gate Monitor">
        <GateMonitorCard projects={filteredProjects} />
      </SectionErrorBoundary>

      {/* Print: tighter chart headers keep the dashboard to two Letter pages with every chart note (U-17). */}
      <div className="grid gap-6 lg:grid-cols-2 print:grid-cols-2">
        <Card className="border-border/60 shadow-sm break-inside-avoid">
          <CardHeader className="print:pb-2">
            <SectionHeader title="Stage Funnel" />
          </CardHeader>
          <CardContent>
            <SectionErrorBoundary fallbackLabel="Stage Funnel Chart">
              <PrismStageFunnelChart projects={filteredProjects} filterType={typeFilter} />
            </SectionErrorBoundary>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-sm break-inside-avoid">
          <CardHeader className="print:pb-2">
            <SectionHeader title="Innovation Mix" />
          </CardHeader>
          <CardContent>
            <SectionErrorBoundary fallbackLabel="Innovation Type Chart">
              <InnovationTypePieChart projects={filteredProjects} />
            </SectionErrorBoundary>
          </CardContent>
        </Card>
      </div>

      <Card id="tour-bubble-chart" className="border-border/60 shadow-sm break-inside-avoid">
        <CardHeader className="print:pb-2">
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
