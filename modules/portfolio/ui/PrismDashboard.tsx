'use client';

import { useMemo, type ReactNode } from 'react';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/composition/store';
import { generatePortfolioKpis } from '@/modules/portfolio/model/portfolio-analytics';
import { detectGridlock } from '@/modules/portfolio/model/gridlock';
import { portfolioAnalytics } from '@/modules/portfolio/model/prism-portfolio';
import { SectionErrorBoundary } from '@/shared/components/error-boundary';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { GateMonitorCard } from '@/modules/gates/ui/GateMonitor';
import { AttentionKpiCards } from './PortfolioKpiCards';
import { TopRisks } from './TopRisks';
import { UpcomingGatesCard } from './UpcomingGates';

/**
 * The dashboard answers one question: what needs a decision this week. The gate reviews the monitor
 * asks for, the ones coming up, and the worst open risks. Whether the mix is right is the Portfolio
 * page's question.
 */
export function PrismDashboard({ banner }: { banner?: ReactNode }) {
  const { prismProjects, prismIdeas, gridlockThreshold } = useStore(
    useShallow((state) => ({
      prismProjects: state.prismProjects,
      prismIdeas: state.prismIdeas,
      gridlockThreshold: portfolioAnalytics(state.portfolioSettings).gridlockThreshold,
    })),
  );
  const kpis = useMemo(() => generatePortfolioKpis(prismProjects, prismIdeas), [prismProjects, prismIdeas]);
  const gridlock = useMemo(() => detectGridlock(prismProjects, gridlockThreshold), [prismProjects, gridlockThreshold]);

  return (
    <div className="flex flex-col gap-6">
      <SectionErrorBoundary fallbackLabel="First-Visit Strip">{banner}</SectionErrorBoundary>

      <SectionErrorBoundary fallbackLabel="KPI Cards">
        <div id="tour-kpi-cards" className="scroll-mt-16">
          <AttentionKpiCards kpis={kpis} gridlock={gridlock} />
        </div>
      </SectionErrorBoundary>

      <SectionErrorBoundary fallbackLabel="Gate Monitor">
        <GateMonitorCard projects={prismProjects} />
      </SectionErrorBoundary>

      <div className="grid items-start gap-6 lg:grid-cols-2 print:grid-cols-2">
        <SectionErrorBoundary fallbackLabel="Upcoming Gate Reviews">
          <UpcomingGatesCard projects={prismProjects} />
        </SectionErrorBoundary>
        <Card className="border-border/60 shadow-sm break-inside-avoid">
          <CardHeader>
            <SectionHeader title="Top Risks" />
          </CardHeader>
          <CardContent>
            <SectionErrorBoundary fallbackLabel="Top Risks">
              <TopRisks projects={prismProjects} />
            </SectionErrorBoundary>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
