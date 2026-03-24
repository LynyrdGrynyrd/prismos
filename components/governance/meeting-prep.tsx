'use client';

import { useShallow } from 'zustand/shallow';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCurrencyShort } from '@/lib/format-utils';
import { aggregateImpactByTarget } from '@/lib/quarterly-snapshot-utils';
import { useStore } from '@/store';
import type { GovernanceEvent } from '@/types/governance-event';

export function MeetingPrep({ event }: { event: GovernanceEvent | null }) {
  const { portfolioConfig, projects, fundingOpportunities, impactEntries } = useStore(useShallow((state) => ({
    portfolioConfig: state.portfolioConfig,
    projects: state.projects,
    fundingOpportunities: state.fundingOpportunities,
    impactEntries: state.impactEntries,
  })));

  if (!event) {
    return (
      <Card className="border-border/60 shadow-sm">
        <CardContent className="p-6 text-sm text-muted-foreground">Select an event to generate meeting prep.</CardContent>
      </Card>
    );
  }

  const baseline = portfolioConfig?.quarterlySnapshots.find((snapshot) => snapshot.id === event.relatedSnapshotId) ?? null;
  const currentKpis = aggregateImpactByTarget(impactEntries);
  const activeProjects = projects.filter((project) => project.status === 'active').length;
  const baselineActiveProjects = baseline?.projectsByStatus.active ?? 0;
  const activePipeline = fundingOpportunities.filter((opportunity) => !['awarded', 'declined'].includes(opportunity.stage)).length;
  const awarded = fundingOpportunities.filter((opportunity) => opportunity.stage === 'awarded').length;
  const submitted = fundingOpportunities.filter((opportunity) => opportunity.stage === 'submitted').length;
  const expiringMemberships = 0; // Membership tracking removed in PrismOS

  return (
    <div className="space-y-4">
      <Card className="border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle>Meeting Prep</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <Metric label="Active Projects" value={String(activeProjects)} detail={baseline ? `Δ ${activeProjects - baselineActiveProjects} vs baseline` : 'No snapshot baseline linked'} />
          <Metric label="Pipeline Opportunities" value={String(activePipeline)} detail={`${submitted} submitted • ${awarded} awarded`} />
          <Metric label="Jobs Created" value={String(currentKpis.jobsCreated ?? 0)} detail={baseline ? `Δ ${(currentKpis.jobsCreated ?? 0) - (baseline.kpiProgress.jobsCreated ?? 0)}` : 'Current KPI total'} />
          <Metric label="Research Funding" value={formatCurrencyShort(currentKpis.researchFundingAttracted ?? 0)} detail={baseline ? `Δ ${formatCurrencyShort((currentKpis.researchFundingAttracted ?? 0) - (baseline.kpiProgress.researchFundingAttracted ?? 0))}` : 'Current KPI total'} />
          <Metric label="Expiring Memberships" value={String(expiringMemberships)} detail="Within 90 days" />
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Portfolio Delta" items={[
          `Projects active now: ${activeProjects}`,
          baseline ? `Baseline active projects: ${baselineActiveProjects}` : 'No baseline snapshot linked',
          `Projects in review gates: ${projects.filter((project) => project.gateStatus === 'in-review').length}`,
        ]} />
        <SectionCard title="Risk Changes" items={[
          `High risks now: ${portfolioConfig?.riskRegister.filter((risk) => risk.likelihood * risk.impact >= 15).length ?? 0}`,
          baseline ? `Baseline high risks: ${baseline.riskSummary.high}` : 'No baseline snapshot linked',
          `Open project risks: ${projects.flatMap((project) => project.risks).filter((risk) => risk.status === 'active').length}`,
        ]} />
        <SectionCard title="Funding Updates" items={[
          `Active pipeline opportunities: ${activePipeline}`,
          `Applications submitted: ${submitted}`,
          `Awards landed: ${awarded}`,
        ]} />
        <SectionCard title="Action Items" items={[
          `Gate decisions pending: ${projects.filter((project) => project.gateStatus === 'in-review').length}`,
          `Memberships expiring in 90 days: ${expiringMemberships}`,
          `Upcoming deadlines in next 30 days: ${portfolioConfig?.governanceEvents.filter((candidate) => !candidate.completed).length ?? 0}`,
        ]} />
      </div>
    </div>
  );
}

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-lg border bg-muted/30 p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className="mt-2 text-xl font-bold">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
    </div>
  );
}

function SectionCard({ title, items }: { title: string; items: string[] }) {
  return (
    <Card className="border-border/60 shadow-sm">
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-muted-foreground">
        {items.map((item) => <p key={item}>{item}</p>)}
      </CardContent>
    </Card>
  );
}
