/**
 * Unit tests for modules/portfolio/model/portfolio-analytics.ts
 *
 * Coverage target: 100% line coverage on all exported functions.
 *
 * @see Cooper, R.G. (2024). "Maximizing Productivity in Product Innovation." PDMA.
 * @see Cooper, R.G. (2004). "Portfolio Management for New Products." Basic Books.
 */

import { describe, it, expect } from 'vitest';
import {
  rankByProductivityIndex,
  buildEcvTimeSeries,
  generateBubbleChartData,
  quadrantOf,
  rewardLine,
  generatePortfolioKpis,
  calculateEcvByEndMarket,
} from '../portfolio-analytics';
import type { PrismProject } from '@/modules/projects/model';
import type { IdeaModel } from '@/modules/ideas/model';
import type { GateReviewRecord, GateSnapshot } from '@/modules/gates/model';
import { applyPatch } from '@/shared/lib/patch';

// ---------------------------------------------------------------------------
// Test fixture helpers
// ---------------------------------------------------------------------------

function makeFinancials(ecv = 0, resourcesRemaining = 1000, unit: 'dollars' | 'person-days' = 'dollars', pi?: number) {
  return {
    devCost: 500,
    commercializationCost: 200,
    validationCost: 300,
    feasibilityCost: 100,
    discountRate: 0.05,
    cashFlows: [] as { year: number; amount: number }[],
    probabilityFeasibilitySuccess: 0.8,
    probabilityDevelopmentSuccess: 0.7,
    probabilityValidationSuccess: 0.8,
    probabilityCommercialSuccess: 0.6,
    resourcesRemaining,
    resourcesRemainingUnit: unit as 'dollars' | 'person-days',
    pv: 5000,
    ecv,
    ...(pi !== undefined ? { productivityIndex: pi } : {}),
  };
}

function makeProject(
  id: string,
  overrides: {
    status?: PrismProject['status'] | undefined;
    innovationType?: PrismProject['innovationType'];
    ecv?: number;
    resourcesRemaining?: number;
    resourcesRemainingUnit?: 'dollars' | 'person-days';
    pi?: number;
    prismEvaluations?: PrismProject['prismEvaluations'];
  } = {},
): PrismProject {
  const {
    status = 'active',
    innovationType = 'incremental',
    ecv = 1000,
    resourcesRemaining = 1000,
    resourcesRemainingUnit = 'dollars',
    pi,
    prismEvaluations = [],
  } = overrides;

  return {
    id,
    portfolioId: 'portfolio-1',
    name: `Project ${id}`,
    description: '',
    stage: 'development',
    gateNumber: 3,
    innovationType,
    status,
    trl: 5,
    processVariant: 'full',
    trackType: 'commercial',
    sponsor: 'VP',
    lead: 'Leader',
    teamMembers: [],
    stakeholders: [],
    prismEvaluations,
    financials: makeFinancials(ecv, resourcesRemaining, resourcesRemainingUnit, pi),
    tags: [],
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2025-01-01T00:00:00Z',
  };
}

function makeIdea(id: string, status: IdeaModel['status']): IdeaModel {
  return {
    id,
    title: `Idea ${id}`,
    description: '',
    submittedBy: 'user',
    submittedAt: '2025-01-01T00:00:00Z',
    status,
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2025-01-01T00:00:00Z',
  };
}

// ---------------------------------------------------------------------------
// 2. rankByProductivityIndex
// ---------------------------------------------------------------------------

describe('rankByProductivityIndex', () => {
  it('returns empty array for empty project list', () => {
    expect(rankByProductivityIndex([])).toEqual([]);
  });

  it('excludes killed and completed projects', () => {
    const projects = [
      makeProject('p1', { status: 'killed', ecv: 1000 }),
      makeProject('p2', { status: 'completed', ecv: 2000 }),
      makeProject('p3', { status: 'active', ecv: 500 }),
    ];
    const result = rankByProductivityIndex(projects);
    expect(result).toHaveLength(1);
    expect(result[0]!.projectId).toBe('p3');
  });

  it('sorts by PI descending — highest PI ranked #1', () => {
    const projects = [
      makeProject('p1', { ecv: 100, resourcesRemaining: 1000 }),  // PI = 0.1
      makeProject('p2', { ecv: 500, resourcesRemaining: 1000 }),  // PI = 0.5
      makeProject('p3', { ecv: 200, resourcesRemaining: 1000 }),  // PI = 0.2
    ];
    const result = rankByProductivityIndex(projects);
    expect(result[0]!.projectId).toBe('p2');
    expect(result[0]!.rank).toBe(1);
    expect(result[1]!.projectId).toBe('p3');
    expect(result[1]!.rank).toBe(2);
    expect(result[2]!.projectId).toBe('p1');
    expect(result[2]!.rank).toBe(3);
  });

  it('ranks a project worth something with nothing left to spend first, without a PI', () => {
    const projects = [
      makeProject('p2', { ecv: 500, resourcesRemaining: 1000 }), // PI 0.5
      makeProject('p1', { ecv: 1000, resourcesRemaining: 0 }),
      makeProject('p3', { ecv: -10, resourcesRemaining: 0 }), // worth less than nothing: no rank
    ];
    expect(rankByProductivityIndex(projects).map((r) => [r.projectId, r.rank, r.pi, r.paidFor])).toEqual([
      ['p1', 1, null, true],
      ['p2', 2, 0.5, false],
      ['p3', null, null, false],
    ]);
  });

  it('never ranks person-days against dollars', () => {
    const projects = [
      makeProject('days', { ecv: 1_103_860, resourcesRemaining: 1_000, resourcesRemainingUnit: 'person-days' }), // 1,103.86 per day
      makeProject('dollars', { ecv: 500, resourcesRemaining: 1000 }),
    ];
    expect(rankByProductivityIndex(projects).map((r) => [r.projectId, r.rank])).toEqual([['dollars', 1], ['days', null]]);
  });

  it('does not rank a project higher for outspending its estimate, and says why it has no rank', () => {
    // Everything left of Development would count as free: ECV up, cost down, PI 9.
    const better = makeProject('better', { ecv: 9_000, resourcesRemaining: 1_000 });
    const projects = [
      { ...better, financials: { ...better.financials, actualCostByStage: { development: better.financials.devCost + 1 } } },
      makeProject('steady', { ecv: 500, resourcesRemaining: 1_000 }),
    ];
    expect(rankByProductivityIndex(projects).map((r) => [r.projectId, r.rank, r.noRank?.reason])).toEqual([
      ['steady', 1, undefined],
      ['better', null, 'Development is over its estimate'],
    ]);
  });

  it('uses cached productivityIndex field when present', () => {
    // p1 has productivityIndex=10 cached but ECV/resources would give 0.1
    const projects = [
      makeProject('p1', { ecv: 100, resourcesRemaining: 1000, pi: 10 }),
      makeProject('p2', { ecv: 500, resourcesRemaining: 1000 }),  // PI = 0.5
    ];
    const result = rankByProductivityIndex(projects);
    // p1 should rank first because cached PI=10 > p2 PI=0.5
    expect(result[0]!.projectId).toBe('p1');
    expect(result[0]!.pi).toBe(10);
  });

  it('rank field is consecutive 1..N', () => {
    const projects = [
      makeProject('p1', { ecv: 300, resourcesRemaining: 1000 }),
      makeProject('p2', { ecv: 200, resourcesRemaining: 1000 }),
      makeProject('p3', { ecv: 100, resourcesRemaining: 1000 }),
    ];
    const result = rankByProductivityIndex(projects);
    expect(result.map((r) => r.rank)).toEqual([1, 2, 3]);
  });

  it('keeps the order of two projects that tie', () => {
    const projects = [
      makeProject('p1', { ecv: 100, resourcesRemaining: 0 }),
      makeProject('p2', { ecv: 200, resourcesRemaining: 0 }),
    ];
    const result = rankByProductivityIndex(projects);
    expect(result[0]!.pi).toBeNull();
    expect(result[1]!.pi).toBeNull();
    expect(result[0]!.rank).toBe(1);
    expect(result[1]!.rank).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// Gate review helpers (buildEcvTimeSeries)
// ---------------------------------------------------------------------------

function review(id: string, decision: GateReviewRecord['decision'], extras: Partial<GateReviewRecord> = {}): GateReviewRecord {
  return {
    id, projectId: 'p1', gateNumber: 1, reviewDate: '2025-01-01', attendees: [], deliverables: [],
    decision, rationale: 'r', mustMeet: [], shouldMeet: [], createdAt: '2025-01-01', updatedAt: '2025-01-01',
    ...extras,
  };
}

function snapshot(gateNumber: number, ecv: number | null): GateSnapshot {
  return {
    gateNumber, capturedAt: `2025-0${gateNumber}-01T12:00:00Z`, ecv, formulaVariant: 'gate-specific',
    inputs: { payoff: 14290, probabilityCommercialSuccess: 0.65, probabilityValidationSuccess: 0.85, probabilityDevelopmentSuccess: 0.70, probabilityFeasibilitySuccess: 1.0, commercializationCost: 2200, validationCost: 900, devCost: 1800, feasibilityCost: 250 },
    ps: null, prismScore: null, pi: null, resourcesRemaining: null,
  };
}

// ---------------------------------------------------------------------------
// 5. buildEcvTimeSeries
// ---------------------------------------------------------------------------

describe('buildEcvTimeSeries', () => {
  it('returns empty array with no reviews', () => {
    expect(buildEcvTimeSeries([])).toEqual([]);
  });

  it('returns empty array when no review has a snapshot', () => {
    expect(buildEcvTimeSeries([review('g1', 'go')])).toEqual([]);
  });

  it('extracts ECV from review snapshots, sorted by gate ascending', () => {
    const series = buildEcvTimeSeries([
      review('g3', 'go', { gateNumber: 3, snapshot: snapshot(3, 1791) }),
      review('g2', 'go', { gateNumber: 2, snapshot: snapshot(2, 1420) }),
    ]);
    expect(series).toEqual([
      { gate: 2, date: '2025-02-01T12:00:00Z', ecv: 1420 },
      { gate: 3, date: '2025-03-01T12:00:00Z', ecv: 1791 },
    ]);
  });

  it('skips snapshots whose ECV is null (Gate 1)', () => {
    const series = buildEcvTimeSeries([
      review('g1', 'go', { snapshot: snapshot(1, null) }),
      review('g2', 'go', { gateNumber: 2, snapshot: snapshot(2, 500) }),
    ]);
    expect(series.map((point) => point.gate)).toEqual([2]);
  });
});

// ---------------------------------------------------------------------------
// 6. generateBubbleChartData
// ---------------------------------------------------------------------------

describe('generateBubbleChartData', () => {
  function evaluated(id: string, ps: number, totalScore: number): PrismProject['prismEvaluations'] {
    return [{
      id: `eval-${id}`,
      projectId: id,
      name: 'Test',
      mode: 'individual',
      raters: [],
      raterScores: [],
      calculations: { mainScores: {}, scoredCriteria: 7, totalScore, ps, psModel: 'lookup' },
      createdAt: '2025-01-01T00:00:00Z',
      updatedAt: '2025-01-01T00:00:00Z',
    }];
  }
  function scored(id: string, overrides: Parameters<typeof makeProject>[1] = {}): PrismProject {
    return makeProject(id, { prismEvaluations: evaluated(id, 60, 70), ...overrides });
  }

  it('returns empty array for empty project list', () => {
    expect(generateBubbleChartData([])).toEqual([]);
  });

  it('excludes killed and completed projects', () => {
    const projects = [
      scored('p1', { status: 'killed' }),
      scored('p2', { status: 'completed' }),
      scored('p3', { status: 'active' }),
    ];
    const result = generateBubbleChartData(projects);
    expect(result).toHaveLength(1);
    expect(result[0]!.id).toBe('p3');
  });

  it('leaves out a project whose PRISM evaluation is not 7 of 7', () => {
    const partial = makeProject('p2', {
      prismEvaluations: [{
        ...evaluated('p2', 0, 0)[0]!,
        calculations: { mainScores: { PA: 9 }, scoredCriteria: 1, totalScore: null, ps: null, psModel: 'lookup' },
      }],
    });
    expect(generateBubbleChartData([scored('p1'), partial]).map((d) => d.id)).toEqual(['p1']);
  });

  it('includes active, on-hold, and red-flag projects', () => {
    const projects = [
      scored('p1', { status: 'active' }),
      scored('p2', { status: 'on-hold' }),
      scored('p3', { status: 'red-flag' }),
    ];
    const result = generateBubbleChartData(projects);
    expect(result).toHaveLength(3);
  });

  // Cooper's risk-reward diagram plots probability of success, not the PRISM score.
  // Robo-Picker scores 50 but its Ps is 35%.
  it('x = Ps (%) from the latest PRISM evaluation, with the score kept for the tooltip', () => {
    const project = makeProject('p2', { prismEvaluations: evaluated('p2', 68, 74) });
    const [point] = generateBubbleChartData([project]);
    expect(point?.x).toBe(68);
    expect(point?.prismScore).toBe(74);
  });

  it('leaves projects without a PRISM evaluation off the chart instead of at Ps 0', () => {
    const result = generateBubbleChartData([makeProject('unscored'), scored('p2')]);
    expect(result.map((r) => r.id)).toEqual(['p2']);
  });

  it('y = what the project is worth if it succeeds: the payoff less the costs still ahead, not weighed by risk', () => {
    // At Gate 3 the $5,000 payoff has development, testing and launch ahead of it; feasibility is behind.
    const project = scored('p1', { ecv: 1791 });
    expect(generateBubbleChartData([project])[0]).toMatchObject({ y: 5000 - (500 + 300 + 200), ecv: 1791 });
    const spent = { ...project, financials: { ...project.financials, actualCostByStage: { development: 400 } } };
    expect(generateBubbleChartData([spent])[0]?.y).toBe(5000 - (100 + 300 + 200));
    // A lower chance of success moves the project left, never down.
    const risky = { ...project, financials: { ...project.financials, probabilityCommercialSuccess: 0.1 } };
    expect(generateBubbleChartData([risky])[0]?.y).toBe(4000);
  });

  it('size = resourcesRemaining', () => {
    const project = scored('p1', { ecv: 1000, resourcesRemaining: 2700 });
    const result = generateBubbleChartData([project]);
    expect(result[0]!.size).toBe(2700);
  });

  it('stage and innovationType fields are passed through', () => {
    const project = scored('p1', { innovationType: 'adjacent' });
    const result = generateBubbleChartData([project]);
    expect(result[0]!.stage).toBe('development');
    expect(result[0]!.innovationType).toBe('adjacent');
  });
});

describe('rewardLine', () => {
  it('is the median of the projects on the diagram', () => {
    expect(rewardLine([9, 1, 5])).toBe(5);
    expect(rewardLine([10, 2, 4, 100])).toBe(7);
  });

  it('is never below $0, and needs two projects to compare', () => {
    expect(rewardLine([-8, -4, 3])).toBe(0);
    expect(rewardLine([5])).toBeNull();
    expect(rewardLine([])).toBeNull();
  });
});

describe('quadrantOf', () => {
  const at = (ps: number, reward: number, ecv = 1) => quadrantOf({ x: ps, y: reward, ecv }, 10);

  it('names the four quadrants', () => {
    expect(at(80, 20)).toBe('Pearl');
    expect(at(20, 20)).toBe('Oyster');
    expect(at(80, 5)).toBe('Bread & Butter');
    expect(at(20, 5)).toBe('White Elephant');
  });

  it('reads Ps as the screen shows it: exactly 50 and 49.6 are likely, 49.4 is not', () => {
    expect(at(50, 20)).toBe('Pearl');
    expect(at(49.6, 20)).toBe('Pearl');
    expect(at(49.4, 20)).toBe('Oyster');
  });

  it('counts a reward on the line as high, but none of $0 or less', () => {
    expect(at(80, 10)).toBe('Pearl');
    expect(at(80, 9.99)).toBe('Bread & Butter');
    expect(quadrantOf({ x: 80, y: 0, ecv: 0 }, 0)).toBe('Bread & Butter');
    expect(quadrantOf({ x: 20, y: 0, ecv: 0 }, 0)).toBe('White Elephant');
  });

  it('gives a project that loses value on average no quadrant, however likely or rich', () => {
    for (const [ps, reward] of [[80, 20], [80, 5], [20, 20], [20, 5]] as const) expect(at(ps, reward, -1)).toBeNull();
    expect(at(80, 20, 0)).toBe('Pearl');
  });
});

// ---------------------------------------------------------------------------
// 7. generatePortfolioKpis
// ---------------------------------------------------------------------------

describe('generatePortfolioKpis', () => {
  it('returns zeros and no average Ps for empty projects and ideas', () => {
    const result = generatePortfolioKpis([], []);
    expect(result.activeProjects).toBe(0);
    expect(result.totalPipelineValue).toBe(0);
    expect(result.avgPs).toBeNull();
    expect(result.lowPsCount).toBe(0);
    expect(result.pendingIdeas).toBe(0);
  });

  it('activeProjects counts every project not killed or completed', () => {
    const projects = [
      makeProject('p1', { status: 'active' }),
      makeProject('p2', { status: 'active' }),
      makeProject('p3', { status: 'on-hold' }),
      makeProject('p4', { status: 'red-flag' }),
      makeProject('p5', { status: 'killed' }),
      makeProject('p6', { status: 'completed' }),
    ];
    const result = generatePortfolioKpis(projects, []);
    expect(result).toMatchObject({ activeProjects: 4, onHold: 1, redFlags: 1 });
  });

  it('totalPipelineValue = sum of ECV across all active (not killed/completed) projects', () => {
    const projects = [
      makeProject('p1', { status: 'active', ecv: 1000 }),
      makeProject('p2', { status: 'on-hold', ecv: 500 }),
      makeProject('p3', { status: 'killed', ecv: 9999 }),      // excluded
      makeProject('p4', { status: 'completed', ecv: 9999 }),   // excluded
    ];
    const result = generatePortfolioKpis(projects, []);
    expect(result.totalPipelineValue).toBe(1500);
  });

  it('avgPs = mean Ps across open projects with PRISM evaluations', () => {
    const makeEval = (ps: number) => ({
      id: `eval-${ps}`,
      projectId: 'p',
      name: 'Eval',
      mode: 'individual' as const,
      raters: [],
      raterScores: [],
      calculations: { mainScores: {}, scoredCriteria: 7, totalScore: 74, ps, psModel: 'lookup' as const },
      createdAt: '2025-01-01T00:00:00Z',
      updatedAt: '2025-01-01T00:00:00Z',
    });
    const projects = [
      makeProject('p1', { status: 'active', prismEvaluations: [makeEval(60)] }),
      makeProject('p2', { status: 'active', prismEvaluations: [makeEval(80)] }),
    ];
    const result = generatePortfolioKpis(projects, []);
    expect(result.avgPs).toBeCloseTo(70, 3);
    expect(result.scoredProjects).toBe(2);
  });

  it('avgPs is null when no projects have PRISM evaluations', () => {
    const projects = [makeProject('p1'), makeProject('p2')];
    const result = generatePortfolioKpis(projects, []);
    expect(result.avgPs).toBeNull();
  });

  it('leaves a partly scored project out of average Ps and the risk counts', () => {
    const partial = makeProject('p1', {
      prismEvaluations: [{
        id: 'eval-p1',
        projectId: 'p1',
        name: 'Initial Evaluation',
        mode: 'individual',
        raters: [],
        raterScores: [],
        calculations: { mainScores: { PA: 9 }, scoredCriteria: 1, totalScore: null, ps: null, psModel: 'lookup' },
        createdAt: '2025-01-01T00:00:00Z',
        updatedAt: '2025-01-01T00:00:00Z',
      }],
    });
    const result = generatePortfolioKpis([partial], []);
    expect(result).toMatchObject({ avgPs: null, scoredProjects: 0, lowPsCount: 0 });
  });

  it('lowPsCount = open projects with Ps < 40', () => {
    const makeEval = (ps: number) => ({
      id: `eval-${ps}`,
      projectId: 'p',
      name: 'Eval',
      mode: 'individual' as const,
      raters: [],
      raterScores: [],
      calculations: { mainScores: {}, scoredCriteria: 7, totalScore: 50, ps, psModel: 'lookup' as const },
      createdAt: '2025-01-01T00:00:00Z',
      updatedAt: '2025-01-01T00:00:00Z',
    });
    const projects = [
      makeProject('p1', { status: 'active', prismEvaluations: [makeEval(35)] }),   // low
      makeProject('p2', { status: 'active', prismEvaluations: [makeEval(39)] }),   // low
      makeProject('p3', { status: 'active', prismEvaluations: [makeEval(40)] }),   // not low (=40, not <40)
      makeProject('p4', { status: 'active', prismEvaluations: [makeEval(68)] }),   // not low
      makeProject('p5', { status: 'active', prismEvaluations: [makeEval(39.6)] }), // not low: shown as 40%
      makeProject('p6', { status: 'active', prismEvaluations: [makeEval(39.4)] }), // low: shown as 39%
    ];
    const result = generatePortfolioKpis(projects, []);
    expect(result.lowPsCount).toBe(3);
  });

  it('pendingIdeas = count of ideas with status submitted or under-review', () => {
    const ideas = [
      makeIdea('i1', 'submitted'),
      makeIdea('i2', 'submitted'),
      makeIdea('i3', 'under-review'),
      makeIdea('i4', 'promoted'),   // not pending
      makeIdea('i5', 'declined'),   // not pending
    ];
    const result = generatePortfolioKpis([], ideas);
    expect(result.pendingIdeas).toBe(3);
  });

  it('uses latest PRISM evaluation (last in array) for Ps', () => {
    const makeEval = (ps: number, id: string) => ({
      id,
      projectId: 'p1',
      name: 'Eval',
      mode: 'individual' as const,
      raters: [],
      raterScores: [],
      calculations: { mainScores: {}, scoredCriteria: 7, totalScore: 74, ps, psModel: 'lookup' as const },
      createdAt: '2025-01-01T00:00:00Z',
      updatedAt: '2025-01-01T00:00:00Z',
    });
    const projects = [
      makeProject('p1', {
        status: 'active',
        prismEvaluations: [makeEval(30, 'e1'), makeEval(75, 'e2')], // latest = e2 with ps=75
      }),
    ];
    const result = generatePortfolioKpis(projects, []);
    // Only p1 contributes → avgPs = 75
    expect(result.avgPs).toBeCloseTo(75, 3);
  });
});

describe('projects without an ECV (Gate 1)', () => {
  function gateOne(id: string): PrismProject {
    const project = makeProject(id, { ecv: 0 });
    return { ...project, gateNumber: 1, financials: { ...project.financials, ecv: null } };
  }

  it('generateBubbleChartData leaves them off the ECV axis', () => {
    const evaluations = (id: string): PrismProject['prismEvaluations'] => [{
      id: `eval-${id}`, projectId: id, name: 'Test', mode: 'individual', raters: [], raterScores: [],
      calculations: { mainScores: {}, scoredCriteria: 7, totalScore: 70, ps: 60, psModel: 'lookup' },
      createdAt: '2025-01-01T00:00:00Z', updatedAt: '2025-01-01T00:00:00Z',
    }];
    const g1 = gateOne('g1');
    const points = generateBubbleChartData([
      makeProject('a', { ecv: 500, prismEvaluations: evaluations('a') }),
      { ...g1, prismEvaluations: evaluations('g1') },
    ]);
    expect(points.map((p) => p.id)).toEqual(['a']);
  });

  it('generatePortfolioKpis sums only real ECVs into pipeline value', () => {
    const kpis = generatePortfolioKpis([makeProject('a', { ecv: 500 }), gateOne('g1')], []);
    expect(kpis).toMatchObject({ totalPipelineValue: 500, valuedProjects: 1 });
  });

  it('generatePortfolioKpis says how much of the pipeline value the ranking refuses', () => {
    const over = makeProject('over', { ecv: 300 });
    const kpis = generatePortfolioKpis(
      [makeProject('a', { ecv: 500 }), { ...over, stage: 'development', financials: { ...over.financials, devCost: 10, actualCostByStage: { development: 20 } } }],
      [],
    );
    expect(kpis).toMatchObject({ totalPipelineValue: 800, valuedProjects: 2, unranked: { projects: 1, value: 300 } });
  });

  it('rankByProductivityIndex gives them no PI', () => {
    const ranked = rankByProductivityIndex([makeProject('a', { ecv: 500 }), gateOne('g1')]);
    expect(ranked.find((r) => r.projectId === 'g1')?.pi).toBeNull();
  });
});

describe('calculateEcvByEndMarket', () => {
  const tagged = (id: string, ecv: number | null, endMarkets: PrismProject['endMarkets'], status?: PrismProject['status']) => {
    const project = makeProject(id, { ecv: ecv ?? 0, status });
    return applyPatch({ ...project, financials: { ...project.financials, ecv } }, { endMarkets });
  };

  it("splits each project's ECV evenly across its end markets, largest market first", () => {
    const { markets } = calculateEcvByEndMarket([
      tagged('a', 6000, ['packaging', 'consumer']),
      tagged('b', 1000, ['consumer']),
      tagged('c', -400, ['industrial']),
    ]);
    expect(markets).toEqual([
      { market: 'consumer', ecv: 4000, projectCount: 2 },
      { market: 'packaging', ecv: 3000, projectCount: 1 },
      { market: 'industrial', ecv: -400, projectCount: 1 },
    ]);
  });

  it('counts the open projects it leaves out: no ECV yet, or no end market', () => {
    const { markets, excluded } = calculateEcvByEndMarket([
      tagged('gate1', null, ['packaging']),
      tagged('untagged', 500, undefined),
      tagged('empty', 500, []),
      tagged('killed', 9000, ['healthcare'], 'killed'),
      tagged('kept', 200, ['healthcare']),
    ]);
    expect(markets).toEqual([{ market: 'healthcare', ecv: 200, projectCount: 1 }]);
    expect(excluded).toBe(3);
  });
});
