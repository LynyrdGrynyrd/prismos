import type { PrismProject, TechnologyNewness, MarketNewness } from '@/types/prism-project';
import type { NewnessMatrixCell, RiskZone } from '@/types/newness-matrix';
import { NEWNESS_MATRIX } from '@/types/newness-matrix';

export interface NewnessMatrixPoint {
  projectId: string;
  projectName: string;
  technologyNewness: TechnologyNewness;
  marketNewness: MarketNewness;
  riskZone: RiskZone;
  label: string;
  resourcesRemaining: number;
}

export interface RiskDistributionSummary {
  low: number;
  medium: number;
  high: number;
  'very-high': number;
  unclassified: number;
}

export function classifyProjectRisk(
  tech: TechnologyNewness,
  market: MarketNewness,
): NewnessMatrixCell | null {
  return (
    NEWNESS_MATRIX.find(c => c.technologyNewness === tech && c.marketNewness === market) ?? null
  );
}

export function buildNewnessMatrixPoints(projects: PrismProject[]): NewnessMatrixPoint[] {
  const points: NewnessMatrixPoint[] = [];

  for (const project of projects) {
    if (project.technologyNewness == null || project.marketNewness == null) continue;

    const cell = classifyProjectRisk(project.technologyNewness, project.marketNewness);
    if (cell == null) continue;

    points.push({
      projectId: project.id,
      projectName: project.name,
      technologyNewness: project.technologyNewness,
      marketNewness: project.marketNewness,
      riskZone: cell.riskZone,
      label: cell.label,
      resourcesRemaining: project.financials.resourcesRemaining,
    });
  }

  return points;
}

export function summarizeRiskDistribution(projects: PrismProject[]): RiskDistributionSummary {
  const summary: RiskDistributionSummary = {
    low: 0,
    medium: 0,
    high: 0,
    'very-high': 0,
    unclassified: 0,
  };

  for (const project of projects) {
    if (project.technologyNewness == null || project.marketNewness == null) {
      summary.unclassified++;
      continue;
    }

    const cell = classifyProjectRisk(project.technologyNewness, project.marketNewness);
    if (cell == null) {
      summary.unclassified++;
    } else {
      summary[cell.riskZone]++;
    }
  }

  return summary;
}
