import { aggregateImpactByTarget } from '@/lib/impact-utils';
import type { ReportSection } from '@/types/report-template';
import type { PortfolioConfig } from '@/types/portfolio';
import type { Project } from '@/types/project';
import type { FundingOpportunity } from '@/types/funding-opportunity';
import type { ImpactEntry } from '@/types/impact';
import type { GovernanceEvent } from '@/types/governance-event';

export type ReportDataBlock =
  | { kind: 'metrics'; items: Array<{ label: string; value: string; detail?: string }> }
  | { kind: 'rows'; columns: string[]; rows: string[][] }
  | { kind: 'text'; text: string };

export type ReportDataContext = {
  portfolioConfig: PortfolioConfig | null;
  projects: Project[];
  fundingOpportunities: FundingOpportunity[];
  impactEntries: ImpactEntry[];
  governanceEvents: GovernanceEvent[];
};

function currency(value: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);
}

export function assembleReportData(dataSource: string | undefined, context: ReportDataContext): ReportDataBlock {
  const { portfolioConfig, projects, fundingOpportunities, impactEntries, governanceEvents } = context;
  switch (dataSource) {
    case 'impact-kpi': {
      const current = aggregateImpactByTarget(impactEntries);
      const items = Object.entries(portfolioConfig?.performanceTargets.metrics ?? {}).slice(0, 6).map(([key, target]) => ({
        label: key,
        value: String(current[key] ?? 0) + ' / ' + String(target),
        detail: target ? String(Math.min(100, ((current[key] ?? 0) / Number(target)) * 100).toFixed(0)) + '% complete' : undefined,
      }));
      return { kind: 'metrics', items };
    }
    case 'funding-sources':
      return { kind: 'rows', columns: ['Funding Source', 'Amount', 'Status'], rows: (portfolioConfig?.fundingSources ?? []).map((source) => [source.name, currency(source.totalAmount), source.status]) };
    case 'projects-milestones':
      return { kind: 'rows', columns: ['Project', 'Stage', 'Milestones'], rows: projects.slice(0, 12).map((project) => [project.name, project.stageId, String(project.milestones.length)]) };
    case 'portfolio-overview':
      return { kind: 'metrics', items: [{ label: 'Projects', value: String(projects.length) }, { label: 'Active', value: String(projects.filter((p) => p.status === 'active').length) }, { label: 'In-Review Gates', value: String(projects.filter((p) => p.gateStatus === 'in-review').length) }, { label: 'Funding Sources', value: String(portfolioConfig?.fundingSources.length ?? 0) }] };
    case 'risk-summary':
      return { kind: 'metrics', items: [{ label: 'Risk Register', value: String(portfolioConfig?.riskRegister.length ?? 0) }, { label: 'High Risks', value: String((portfolioConfig?.riskRegister ?? []).filter((r) => r.likelihood * r.impact >= 15).length) }, { label: 'In-Review Gates', value: String(projects.filter((p) => p.gateStatus === 'in-review').length) }] };
    case 'pipeline-summary':
      return { kind: 'rows', columns: ['Stage', 'Count'], rows: Object.entries(fundingOpportunities.reduce<Record<string,number>>((acc, item) => { acc[item.stage] = (acc[item.stage] ?? 0) + 1; return acc; }, {})).map(([stage, count]) => [stage, String(count)]) };
    case 'governance-upcoming':
      return { kind: 'rows', columns: ['Event', 'Date', 'Type'], rows: governanceEvents.slice().sort((l, r) => Date.parse(l.date) - Date.parse(r.date)).slice(0, 8).map((event) => [event.title, event.date, event.type]) };
    case 'partner-ecosystem-summary':
      return { kind: 'metrics', items: [{ label: 'Partners', value: String(portfolioConfig?.partnerEcosystem.length ?? 0) }, { label: 'Active Projects', value: String(projects.filter((p) => p.status === 'active').length) }, { label: 'Funding Sources', value: String(portfolioConfig?.fundingSources.length ?? 0) }] };
    default:
      return { kind: 'text', text: 'No data available for this section.' };
  }
}

export function resolveSection(section: ReportSection, context: ReportDataContext): ReportSection & { rendered: ReportDataBlock } {
  return { ...section, rendered: section.type === 'narrative' ? { kind: 'text', text: section.content ?? '' } : assembleReportData(section.dataSource, context) };
}
