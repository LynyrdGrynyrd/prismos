import type { ReportAudience, ReportSection, ReportSectionType } from '@/types/report-template';

export type ReportTemplateConfig = {
  audience: ReportAudience;
  title: string;
  description: string;
  sections: ReportSection[];
};

function section(id: string, title: string, type: ReportSectionType, order: number, dataSource?: string): ReportSection {
  return { id, title, type, dataSource, content: type === 'narrative' ? '' : undefined, order };
}

export const REPORT_TEMPLATES: ReportTemplateConfig[] = [
  {
    audience: 'board',
    title: 'Board Portfolio Review',
    description: 'Board-ready overview of portfolio health, risk posture, pipeline movement, and governance actions.',
    sections: [
      section('portfolio-overview', 'Portfolio Overview', 'auto-data', 1, 'portfolio-overview'),
      section('risk-summary', 'Risk Summary', 'auto-data', 2, 'risk-summary'),
      section('pipeline-summary', 'Pipeline Summary', 'chart', 3, 'pipeline-summary'),
      section('governance-upcoming', 'Upcoming Governance Events', 'table', 4, 'governance-upcoming'),
      section('board-notes', 'Board Notes', 'narrative', 5),
    ],
  },
  {
    audience: 'partner',
    title: 'Partner Ecosystem Report',
    description: 'Partner-facing summary of ecosystem engagement and funding activity.',
    sections: [
      section('partner-summary', 'Partner Ecosystem Summary', 'auto-data', 1, 'partner-ecosystem-summary'),
      section('funding-util', 'Funding Utilization', 'table', 2, 'funding-sources'),
      section('partner-notes', 'Partner Commentary', 'narrative', 3),
    ],
  },
  {
    audience: 'annual-impact',
    title: 'Annual Impact Report',
    description: 'Annual impact story covering KPIs, project milestones, and portfolio performance.',
    sections: [
      section('annual-kpis', 'Impact KPI Summary', 'auto-data', 1, 'impact-kpi'),
      section('annual-projects', 'Project Milestones', 'table', 2, 'projects-milestones'),
      section('annual-narrative', 'Annual Narrative', 'narrative', 3),
    ],
  },
];
