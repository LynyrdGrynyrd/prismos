/**
 * Newness/Risk Matrix — pure functions for the 3×3 Tech-newness × Market-newness grid.
 *
 * @see Roberts, E.B. & Berry, C.A. (1985). "Entering New Businesses: Selecting Strategies for Success." Sloan Management Review 26(3): 3–17. — primary source for the 3×3 newness matrix.
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM 68(4). — modern PrismOS-aligned bucketing.
 */

import type { PrismProject, TechnologyNewness, MarketNewness } from '@/modules/projects/model';
import type { NewnessMatrixCell, RiskZone } from './newness-matrix-schema';
import { NEWNESS_MATRIX } from './newness-matrix-schema';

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
