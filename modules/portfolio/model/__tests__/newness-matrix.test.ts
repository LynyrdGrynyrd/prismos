import { describe, it, expect } from 'vitest';
import {
  classifyProjectRisk,
  buildNewnessMatrixPoints,
  summarizeRiskDistribution,
} from '../newness-matrix';
import {
  PHASE2_FIXTURE_PROJECTS,
  COMPLETED_HIT_PROJECT,
  VERY_HIGH_RISK_PROJECT,
} from '@/composition/testing/fixtures/phase2-projects';
import type { PrismProject } from '@/modules/projects/model';

function makeProject(
  id: string,
  tech: PrismProject['technologyNewness'],
  market: PrismProject['marketNewness'],
): PrismProject {
  return { ...COMPLETED_HIT_PROJECT, id, technologyNewness: tech, marketNewness: market };
}

describe('classifyProjectRisk', () => {
  it('new + new → very-high risk', () => {
    const cell = classifyProjectRisk('new', 'new');
    expect(cell).not.toBeNull();
    expect(cell!.riskZone).toBe('very-high');
  });

  it('base + base → low risk', () => {
    const cell = classifyProjectRisk('base', 'base');
    expect(cell).not.toBeNull();
    expect(cell!.riskZone).toBe('low');
  });

  it('familiar + familiar → medium risk', () => {
    const cell = classifyProjectRisk('familiar', 'familiar');
    expect(cell).not.toBeNull();
    expect(cell!.riskZone).toBe('medium');
  });

  it('familiar + new → high risk', () => {
    const cell = classifyProjectRisk('familiar', 'new');
    expect(cell).not.toBeNull();
    expect(cell!.riskZone).toBe('high');
  });

  it('new + familiar → high risk', () => {
    const cell = classifyProjectRisk('new', 'familiar');
    expect(cell).not.toBeNull();
    expect(cell!.riskZone).toBe('high');
  });

  it('base + new → medium risk', () => {
    const cell = classifyProjectRisk('base', 'new');
    expect(cell).not.toBeNull();
    expect(cell!.riskZone).toBe('medium');
  });
});

describe('buildNewnessMatrixPoints', () => {
  it('excludes projects with undefined technologyNewness or marketNewness', () => {
    const p: PrismProject = {
      ...COMPLETED_HIT_PROJECT,
      id: 'incomplete',
      technologyNewness: undefined,
      marketNewness: undefined,
    };
    const points = buildNewnessMatrixPoints([p]);
    expect(points).toHaveLength(0);
  });

  it('excludes project missing only one newness dimension', () => {
    const p: PrismProject = {
      ...COMPLETED_HIT_PROJECT,
      id: 'half',
      technologyNewness: 'new',
      marketNewness: undefined,
    };
    const points = buildNewnessMatrixPoints([p]);
    expect(points).toHaveLength(0);
  });

  it('includes complete projects and maps correct riskZone', () => {
    const p = makeProject('vh', 'new', 'new');
    const points = buildNewnessMatrixPoints([p]);
    expect(points).toHaveLength(1);
    expect(points[0]!.riskZone).toBe('very-high');
    expect(points[0]!.projectId).toBe('vh');
  });

  it('fixture data excludes projects without newness data', () => {
    const points = buildNewnessMatrixPoints(PHASE2_FIXTURE_PROJECTS);
    // All 8 fixture projects have both newness fields set
    expect(points).toHaveLength(8);
  });

  it('resourcesRemaining is carried through', () => {
    const points = buildNewnessMatrixPoints([VERY_HIGH_RISK_PROJECT]);
    expect(points[0]!.resourcesRemaining).toBe(VERY_HIGH_RISK_PROJECT.financials.resourcesRemaining);
  });
});

describe('summarizeRiskDistribution', () => {
  it('empty portfolio → all zeros', () => {
    const summary = summarizeRiskDistribution([]);
    expect(summary.low).toBe(0);
    expect(summary.medium).toBe(0);
    expect(summary.high).toBe(0);
    expect(summary['very-high']).toBe(0);
    expect(summary.unclassified).toBe(0);
  });

  it('projects without newness → counted as unclassified', () => {
    const p: PrismProject = {
      ...COMPLETED_HIT_PROJECT,
      id: 'unc',
      technologyNewness: undefined,
      marketNewness: undefined,
    };
    const summary = summarizeRiskDistribution([p]);
    expect(summary.unclassified).toBe(1);
    expect(summary.low + summary.medium + summary.high + summary['very-high']).toBe(0);
  });

  it('correctly counts risk zones from mixed projects', () => {
    const projects = [
      makeProject('low1', 'base', 'base'),
      makeProject('low2', 'base', 'familiar'),
      makeProject('med1', 'familiar', 'familiar'),
      makeProject('high1', 'new', 'familiar'),
      makeProject('vh1', 'new', 'new'),
    ];
    const summary = summarizeRiskDistribution(projects);
    expect(summary.low).toBe(2);
    expect(summary.medium).toBe(1);
    expect(summary.high).toBe(1);
    expect(summary['very-high']).toBe(1);
    expect(summary.unclassified).toBe(0);
  });

  it('fixture data produces correct total count', () => {
    const summary = summarizeRiskDistribution(PHASE2_FIXTURE_PROJECTS);
    const total =
      summary.low + summary.medium + summary.high + summary['very-high'] + summary.unclassified;
    expect(total).toBe(PHASE2_FIXTURE_PROJECTS.length);
  });

  it('VERY_HIGH_RISK_PROJECT is counted in very-high zone', () => {
    const summary = summarizeRiskDistribution([VERY_HIGH_RISK_PROJECT]);
    expect(summary['very-high']).toBe(1);
  });
});
