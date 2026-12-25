import { describe, it, expect } from 'vitest';
import {
  calculateScenarioResult,
  optimizePortfolio,
  compareScenarios,
  leftOutReason,
  scenarioDecisions,
} from '../scenario-engine';
import type { PrismProject } from '@/modules/projects/model';

// ---------------------------------------------------------------------------
// Test fixture factory
// ---------------------------------------------------------------------------

function makeProject(
  id: string,
  overrides?: {
    status?: PrismProject['status'];
    innovationType?: PrismProject['innovationType'];
    ecv?: number;
    resourcesRemaining?: number;
    resourcesRemainingUnit?: 'dollars' | 'person-days';
    fuzzyPayoff?: PrismProject['financials']['fuzzyPayoff'];
  },
): PrismProject {
  const ecv = overrides?.ecv ?? 200_000;
  const resourcesRemaining = overrides?.resourcesRemaining ?? 100_000;
  return {
    id,
    portfolioId: 'portfolio-test',
    name: `Project ${id}`,
    description: '',
    stage: 'development',
    gateNumber: 3,
    innovationType: overrides?.innovationType ?? 'incremental',
    status: overrides?.status ?? 'active',
    trl: 4,
    processVariant: 'full',
    trackType: 'commercial',
    sponsor: 'sponsor',
    lead: 'lead',
    teamMembers: [],
    stakeholders: [],
    prismEvaluations: [],
    tags: [],
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
    financials: {
      devCost: 100_000,
      commercializationCost: 50_000,
      validationCost: 30_000,
      feasibilityCost: 20_000,
      discountRate: 0.08,
      cashFlows: [],
      probabilityFeasibilitySuccess: 0.8,
      probabilityDevelopmentSuccess: 0.7,
      probabilityValidationSuccess: 0.8,
      probabilityCommercialSuccess: 0.6,
      resourcesRemaining,
      resourcesRemainingUnit: overrides?.resourcesRemainingUnit ?? 'dollars',
      pv: 500_000,
      ecv,
      ...(overrides?.fuzzyPayoff ? { fuzzyPayoff: overrides.fuzzyPayoff } : {}),
    },
  };
}

// ---------------------------------------------------------------------------
// calculateScenarioResult
// ---------------------------------------------------------------------------

describe('calculateScenarioResult', () => {
  it('3 projects, include 2 → correct aggregate ECV, resources, PI', () => {
    const projects = [
      makeProject('a', { ecv: 300_000, resourcesRemaining: 100_000 }),
      makeProject('b', { ecv: 200_000, resourcesRemaining: 80_000 }),
      makeProject('c', { ecv: 150_000, resourcesRemaining: 50_000 }),
    ];
    const result = calculateScenarioResult(projects, ['a', 'b']);
    expect(result.totalEcv).toBe(500_000);
    expect(result.totalResources).toBe(180_000);
    expect(result.portfolioPi).toBeCloseTo(500_000 / 180_000);
    expect(result.projectCount).toBe(2);
  });

  it('include none → zero ECV, null PI, zero counts', () => {
    const projects = [makeProject('a'), makeProject('b')];
    const result = calculateScenarioResult(projects, []);
    expect(result.totalEcv).toBe(0);
    expect(result.totalResources).toBe(0);
    expect(result.portfolioPi).toBeNull();
    expect(result.projectCount).toBe(0);
  });

  it('leaves a project with a blank cost out of the PI: the ECV counts that cost as free', () => {
    const blank = makeProject('blank', { ecv: 900_000, resourcesRemaining: 10_000 });
    const projects = [makeProject('a', { ecv: 300_000, resourcesRemaining: 100_000 }), { ...blank, financials: { ...blank.financials, validationCost: 0 } }];
    expect(calculateScenarioResult(projects, ['a', 'blank']).portfolioPi).toBe(3);
  });

  it('leaves projects without an ECV out of the portfolio PI, on both sides, but not out of resources', () => {
    // A Gate 1 project and an AI-adoption project have no ECV, so no PI (AGENTS.md).
    const noEcv = (id: string, extra: Partial<PrismProject>): PrismProject => {
      const base = makeProject(id, { resourcesRemaining: 60_000 });
      return { ...base, ...extra, financials: { ...base.financials, ecv: null } };
    };
    const projects = [
      makeProject('a', { ecv: 300_000, resourcesRemaining: 100_000 }),
      makeProject('b', { ecv: 200_000, resourcesRemaining: 100_000 }),
      noEcv('gate1', { gateNumber: 1, stage: 'scoping' }),
      noEcv('tool', { trackType: 'ai-adoption', processVariant: 'rapid' }),
    ];
    const withAll = calculateScenarioResult(projects, ['a', 'b', 'gate1', 'tool']);
    // Was 500k / 320k = 1.5625: the two projects without an ECV counted as worth $0.
    expect(withAll.portfolioPi).toBeCloseTo(500_000 / 200_000);
    expect(withAll.totalResources).toBe(320_000);
    expect(withAll.projectsWithoutEcv).toBe(2);
    // Ticking a project with no ECV in or out leaves the PI where it is.
    expect(calculateScenarioResult(projects, ['a', 'b']).portfolioPi).toBe(withAll.portfolioPi);
    // Only projects without an ECV: no PI at all, never 0.
    expect(calculateScenarioResult(projects, ['gate1', 'tool']).portfolioPi).toBeNull();
  });

  it('include all → matches full portfolio sums', () => {
    const projects = [
      makeProject('a', { ecv: 100_000, resourcesRemaining: 40_000 }),
      makeProject('b', { ecv: 200_000, resourcesRemaining: 60_000 }),
      makeProject('c', { ecv: 50_000, resourcesRemaining: 20_000 }),
    ];
    const result = calculateScenarioResult(projects, ['a', 'b', 'c']);
    expect(result.totalEcv).toBe(350_000);
    expect(result.totalResources).toBe(120_000);
    expect(result.projectCount).toBe(3);
  });

  it('adds the stored option values and averages the success factors, each project counting once', () => {
    const projects = [
      makeProject('a', {
        ecv: 100_000,
        resourcesRemaining: 50_000,
        fuzzyPayoff: {
          npvPessimistic: 1,
          npvMostLikely: 5,
          npvOptimistic: 10,
          computedAt: '2024-01-01T00:00:00Z',
          rov: 80_000,
          positiveAreaFraction: 0.9,
          possibilisticMean: 5.17,
        },
      }),
      makeProject('b', {
        ecv: 200_000,
        resourcesRemaining: 80_000,
        fuzzyPayoff: {
          npvPessimistic: -2,
          npvMostLikely: 5,
          npvOptimistic: 18,
          computedAt: '2024-01-01T00:00:00Z',
          rov: 40_000,
          positiveAreaFraction: 0.6,
          possibilisticMean: 6,
        },
      }),
    ];
    const result = calculateScenarioResult(projects, ['a', 'b']);
    expect(result.aggregateRov).toBe(120_000);
    expect(result.meanSuccessFactor).toBeCloseTo(0.75);
  });

  it('has no option value or success factor when no project stores a fuzzy pay-off', () => {
    const projects = [makeProject('a'), makeProject('b')];
    const result = calculateScenarioResult(projects, ['a', 'b']);
    expect(result.aggregateRov).toBeNull();
    expect(result.meanSuccessFactor).toBeNull();
  });

  it('keeps person-days out of the dollar total and the PI, and counts the projects left out', () => {
    const projects = [
      makeProject('a', { ecv: 300_000, resourcesRemaining: 100_000 }),
      makeProject('days', { ecv: 1_000_000, resourcesRemaining: 1_000, resourcesRemainingUnit: 'person-days' }),
    ];
    const result = calculateScenarioResult(projects, ['a', 'days']);
    expect(result).toMatchObject({ totalEcv: 1_300_000, totalResources: 100_000, portfolioPi: 3, projectsInPersonDays: 1 });
  });

  it('lets a negative option value lower the total without touching the mean success factor', () => {
    const payoff = { npvPessimistic: -9, npvMostLikely: -5, npvOptimistic: 3, computedAt: '2024-01-01T00:00:00Z', possibilisticMean: -4 };
    const projects = [
      makeProject('good', { fuzzyPayoff: { ...payoff, rov: 90_000, positiveAreaFraction: 0.9 } }),
      makeProject('bad', { fuzzyPayoff: { ...payoff, rov: -30_000, positiveAreaFraction: 0.1 } }),
    ];
    // One without a pay-off counts in neither: it has no success factor of 0.
    const result = calculateScenarioResult([...projects, makeProject('none')], ['good', 'bad', 'none']);
    expect(result).toMatchObject({ aggregateRov: 60_000, projectsWithPayoff: 2, projectCount: 3 });
    // Weighting by a signed option value read (81,000 - 3,000) / 60,000 = 130%.
    expect(result.meanSuccessFactor).toBeCloseTo(0.5);
  });

  it('counts nothing of a project killed or completed since the scenario was saved', () => {
    const projects = [
      makeProject('a', { ecv: 300_000, resourcesRemaining: 100_000 }),
      makeProject('killed', { ecv: 200_000, resourcesRemaining: 50_000, status: 'killed' }),
      makeProject('launched', { ecv: 400_000, resourcesRemaining: 10_000, status: 'completed' }),
    ];
    const result = calculateScenarioResult(projects, ['a', 'killed', 'launched']);
    expect(result).toMatchObject({ totalEcv: 300_000, totalResources: 100_000, portfolioPi: 3, projectCount: 1 });
  });
});

describe('leftOutReason', () => {
  const reason = (financials: Partial<PrismProject['financials']>) => {
    const base = makeProject('a');
    return leftOutReason({ ...base, financials: { ...base.financials, ...financials } });
  };

  it('names what rules a project out at any budget, else the budget', () => {
    expect(reason({ resourcesRemainingUnit: 'person-days', ecv: -5 })).toBe('Counted in person-days, not dollars');
    expect(reason({ ecv: null })).toBe('Needs a cash flow');
    expect(reason({ ecv: -5 })).toBe('Worth $0 or less');
    expect(reason({ ecv: 0 })).toBe('Worth $0 or less');
    expect(reason({ ecv: 5 })).toBe('Did not fit the budget');
  });
});

describe('scenarioDecisions', () => {
  const read = (projects: PrismProject[], included: string[]) =>
    scenarioDecisions(projects, included).map(({ project, decision, changes }) => [project.id, decision, changes]);

  it('funds the selection and holds the rest, the ones that change something first', () => {
    const projects = [
      makeProject('runs'),
      makeProject('stays-held', { status: 'on-hold' }),
      makeProject('resumes', { status: 'on-hold' }),
      makeProject('stops', { status: 'red-flag' }),
      makeProject('killed', { status: 'killed' }),
    ];
    expect(read(projects, ['runs', 'resumes', 'killed'])).toEqual([
      ['resumes', 'fund', true],
      ['stops', 'hold', true],
      ['runs', 'fund', false],
      ['stays-held', 'hold', false],
    ]);
  });

  it('never says to hold a project nobody can value yet, only that it is not valued and why', () => {
    const early = makeProject('early');
    const projects = [
      makeProject('stops'),
      { ...early, stage: 'discovery' as const, gateNumber: 1, financials: { ...early.financials, ecv: null } },
      makeProject('days', { resourcesRemainingUnit: 'person-days' }),
    ];
    expect(scenarioDecisions(projects, []).map(({ project, decision, notValued }) => [project.id, decision, notValued])).toEqual([
      ['stops', 'hold', null],
      ['early', 'not-valued', 'Too early at Gate 1'],
      ['days', 'not-valued', 'Counted in person-days, not dollars'],
    ]);
    // Ticked, it is the user's own call to fund it, and the reason stays.
    expect(scenarioDecisions(projects, ['early']).find(({ project }) => project.id === 'early')).toMatchObject({ decision: 'fund', notValued: 'Too early at Gate 1' });
  });

  it('asks nothing about a launched product, which has nothing left to fund', () => {
    expect(read([{ ...makeProject('launched'), stage: 'post-launch' }], [])).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// optimizePortfolio
// ---------------------------------------------------------------------------

describe('optimizePortfolio', () => {
  it('3 projects with different PI, constraint allows 2 → highest-PI pair selected', () => {
    // PI: a=300k/100k=3.0, b=200k/100k=2.0, c=400k/200k=2.0
    // constraint=200k → greedy picks a(100k, rem=100k), then b(100k, rem=0)
    const projects = [
      makeProject('a', { ecv: 300_000, resourcesRemaining: 100_000 }),
      makeProject('b', { ecv: 200_000, resourcesRemaining: 100_000 }),
      makeProject('c', { ecv: 400_000, resourcesRemaining: 200_000 }),
    ];
    const result = optimizePortfolio(projects, 200_000);
    expect(result).toContain('a');
    expect(result).toContain('b');
    expect(result).not.toContain('c');
    expect(result).toHaveLength(2);
  });

  it('funds no project whose stage has outspent its estimate, nor one on chances nobody entered', () => {
    const base = makeProject('a', { ecv: 900_000, resourcesRemaining: 1_000 });
    const overspent = { ...base, id: 'over', financials: { ...base.financials, actualCostByStage: { development: base.financials.devCost + 1 } } };
    const even = { probabilityFeasibilitySuccess: 0.5, probabilityDevelopmentSuccess: 0.5, probabilityValidationSuccess: 0.5, probabilityCommercialSuccess: 0.5 };
    const untouched = { ...base, id: 'untouched', financials: { ...base.financials, ...even } };
    expect(optimizePortfolio([overspent, untouched, makeProject('checked')], 10_000_000)).toEqual(['checked']);
  });

  it('constraint = 0 → empty result', () => {
    const projects = [makeProject('a'), makeProject('b')];
    expect(optimizePortfolio(projects, 0)).toHaveLength(0);
  });

  it('very large constraint → all projects included', () => {
    const projects = [
      makeProject('a', { ecv: 100_000, resourcesRemaining: 50_000 }),
      makeProject('b', { ecv: 200_000, resourcesRemaining: 80_000 }),
      makeProject('c', { ecv: 300_000, resourcesRemaining: 120_000 }),
    ];
    const result = optimizePortfolio(projects, 10_000_000);
    expect(result).toHaveLength(3);
    expect(result).toContain('a');
    expect(result).toContain('b');
    expect(result).toContain('c');
  });

  it('passes over a project too big for what is left and funds the next that fits', () => {
    const projects = [
      makeProject('a', { ecv: 500_000, resourcesRemaining: 60_000 }), // PI 8.3
      makeProject('b', { ecv: 150_000, resourcesRemaining: 50_000 }), // PI 3.0, too big for the 5K left
      makeProject('c', { ecv: 10_000, resourcesRemaining: 5_000 }), // PI 2.0
    ];
    expect(optimizePortfolio(projects, 65_000)).toEqual(['a', 'c']);
  });

  it('never funds a project that loses value on average, however much budget is left', () => {
    const projects = [
      makeProject('good', { ecv: 100_000, resourcesRemaining: 50_000 }),
      makeProject('bad', { ecv: -807_000, resourcesRemaining: 50_000 }),
      makeProject('nothing', { ecv: 0, resourcesRemaining: 50_000 }),
    ];
    expect(optimizePortfolio(projects, 10_000_000)).toEqual(['good']);
  });

  it('leaves out a project counted in person-days, which a budget in dollars cannot pay for', () => {
    const days = makeProject('days', { ecv: 1_000_000, resourcesRemaining: 1_000, resourcesRemainingUnit: 'person-days' });
    expect(optimizePortfolio([days, makeProject('a', { ecv: 100_000, resourcesRemaining: 50_000 })], 10_000_000)).toEqual(['a']);
  });

  it('takes the same candidates as the MILP optimizer: on-hold and red-flag included', () => {
    const projects = [
      makeProject('a', { status: 'on-hold' }),
      makeProject('b', { status: 'red-flag' }),
      makeProject('c', { status: 'killed' }),
    ];
    expect(optimizePortfolio(projects, 10_000_000).sort()).toEqual(['a', 'b']);
  });

  it('no active projects → empty result', () => {
    const projects = [
      makeProject('a', { status: 'completed' }),
      makeProject('b', { status: 'killed' }),
    ];
    expect(optimizePortfolio(projects, 1_000_000)).toHaveLength(0);
  });

  it('ties in PI → deterministic (same result on repeated calls)', () => {
    const projects = [
      makeProject('a', { ecv: 200_000, resourcesRemaining: 100_000 }), // PI=2
      makeProject('b', { ecv: 200_000, resourcesRemaining: 100_000 }), // PI=2
      makeProject('c', { ecv: 200_000, resourcesRemaining: 100_000 }), // PI=2
    ];
    const result1 = optimizePortfolio(projects, 200_000);
    const result2 = optimizePortfolio(projects, 200_000);
    expect(result1).toEqual(result2);
    expect(result1).toHaveLength(2);
  });

  it('funds a project with nothing left to spend first, at no cost to the budget', () => {
    const projects = [
      makeProject('b', { ecv: 200_000, resourcesRemaining: 50_000 }),
      makeProject('a', { ecv: 500_000, resourcesRemaining: 0 }),
    ];
    expect(optimizePortfolio(projects, 50_000)).toEqual(['a', 'b']);
  });
});

// ---------------------------------------------------------------------------
// compareScenarios
// ---------------------------------------------------------------------------

describe('compareScenarios', () => {
  it('baseline vs subset → correct positive/negative deltas', () => {
    const projects = [
      makeProject('a', { ecv: 300_000, resourcesRemaining: 100_000 }),
      makeProject('b', { ecv: 200_000, resourcesRemaining: 80_000 }),
      makeProject('c', { ecv: 100_000, resourcesRemaining: 40_000 }),
    ];
    const baseline = calculateScenarioResult(projects, ['a', 'b', 'c']);
    const scenario = calculateScenarioResult(projects, ['a']);
    const delta = compareScenarios(baseline, scenario);

    expect(delta.deltaEcv).toBeCloseTo(-300_000); // 300k - 600k
    expect(delta.deltaResources).toBeCloseTo(-120_000); // 100k - 220k
    expect(delta.deltaProjectCount).toBe(-2);
    // scenario PI = 300k/100k = 3.0; baseline PI = 600k/220k ≈ 2.727
    expect(delta.deltaPi).not.toBeNull();
    if (delta.deltaPi !== null) {
      expect(delta.deltaPi).toBeCloseTo(3.0 - 600_000 / 220_000);
    }
  });

  it('identical scenarios → all numeric deltas = 0', () => {
    const projects = [makeProject('a', { ecv: 300_000, resourcesRemaining: 100_000 })];
    const result = calculateScenarioResult(projects, ['a']);
    const delta = compareScenarios(result, result);
    expect(delta.deltaEcv).toBe(0);
    expect(delta.deltaResources).toBe(0);
    expect(delta.deltaProjectCount).toBe(0);
    expect(delta.deltaPi).toBe(0);
    // no FPOM data → both aggregateRov null → deltaRov null
    expect(delta.deltaRov).toBeNull();
  });

  it('null PI in both (empty portfolios) → deltaPi is null', () => {
    const empty = calculateScenarioResult([], []);
    const delta = compareScenarios(empty, empty);
    expect(delta.deltaPi).toBeNull();
  });

  it('null PI in one scenario → deltaPi is null', () => {
    const projects = [makeProject('a', { ecv: 200_000, resourcesRemaining: 100_000 })];
    const withProjects = calculateScenarioResult(projects, ['a']);
    const empty = calculateScenarioResult([], []);
    expect(compareScenarios(empty, withProjects).deltaPi).toBeNull();
    expect(compareScenarios(withProjects, empty).deltaPi).toBeNull();
  });

  it('deltaRov computed correctly when both scenarios have FPOM data', () => {
    const projects = [
      makeProject('a', {
        ecv: 100_000,
        resourcesRemaining: 50_000,
        fuzzyPayoff: {
          npvPessimistic: 1,
          npvMostLikely: 5,
          npvOptimistic: 10,
          computedAt: '2024-01-01T00:00:00Z',
          rov: 80_000,
          positiveAreaFraction: 0.9,
          possibilisticMean: 5.17,
        },
      }),
      makeProject('b', {
        ecv: 200_000,
        resourcesRemaining: 80_000,
        fuzzyPayoff: {
          npvPessimistic: -2,
          npvMostLikely: 5,
          npvOptimistic: 18,
          computedAt: '2024-01-01T00:00:00Z',
          rov: 40_000,
          positiveAreaFraction: 0.6,
          possibilisticMean: 6,
        },
      }),
    ];
    const baseline = calculateScenarioResult(projects, ['a', 'b']); // aggregateRov=120k
    const scenario = calculateScenarioResult(projects, ['a']);       // aggregateRov=80k
    const delta = compareScenarios(baseline, scenario);
    expect(delta.deltaRov).toBeCloseTo(-40_000); // 80k - 120k
  });
});

describe('projects without an ECV (Gate 1)', () => {
  function gateOne(id: string): PrismProject {
    const project = makeProject(id);
    return { ...project, gateNumber: 1, financials: { ...project.financials, ecv: null } };
  }

  it('optimizePortfolio does not select them, since they have no PI', () => {
    expect(optimizePortfolio([makeProject('a'), gateOne('g1')], 1_000_000)).toEqual(['a']);
  });

  it('calculateScenarioResult adds no ECV for them but counts their resources', () => {
    const result = calculateScenarioResult([makeProject('a'), gateOne('g1')], ['a', 'g1']);
    expect(result.totalEcv).toBe(200_000);
    expect(result.totalResources).toBe(200_000);
  });
});
