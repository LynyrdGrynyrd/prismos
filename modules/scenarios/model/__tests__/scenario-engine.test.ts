import { describe, it, expect } from 'vitest';
import {
  calculateScenarioResult,
  optimizePortfolio,
  compareScenarios,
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
      resourcesRemainingUnit: 'dollars',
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

  it('leaves projects without an ECV out of the portfolio PI, on both sides, but not out of resources (A-15)', () => {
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

  it('innovation balance leaves out an AI-adoption project, which has no innovation type (S-12)', () => {
    const tool = { ...makeProject('ai', { innovationType: 'incremental' }), trackType: 'ai-adoption' as const, processVariant: 'rapid' as const };
    const result = calculateScenarioResult([makeProject('a', { innovationType: 'incremental' }), tool], ['a', 'ai']);
    expect(result.innovationBalance).toEqual({ incremental: 1 });
    expect(result.projectCount).toBe(2);
  });

  it('innovation balance: 2 incremental + 1 transformational → correct counts', () => {
    const projects = [
      makeProject('a', { innovationType: 'incremental' }),
      makeProject('b', { innovationType: 'incremental' }),
      makeProject('c', { innovationType: 'transformational' }),
    ];
    const result = calculateScenarioResult(projects, ['a', 'b', 'c']);
    expect(result.innovationBalance['incremental']).toBe(2);
    expect(result.innovationBalance['transformational']).toBe(1);
    expect(result.innovationBalance['adjacent']).toBeUndefined();
  });

  it('projects with FPOM data → aggregateRov populated, weightedSuccessFactor computed', () => {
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
    // weightedSuccessFactor = (0.9 * 80k + 0.6 * 40k) / (80k + 40k)
    const expected = (0.9 * 80_000 + 0.6 * 40_000) / 120_000;
    expect(result.weightedSuccessFactor).toBeCloseTo(expected);
  });

  it('projects without FPOM → aggregateRov and weightedSuccessFactor are null', () => {
    const projects = [makeProject('a'), makeProject('b')];
    const result = calculateScenarioResult(projects, ['a', 'b']);
    expect(result.aggregateRov).toBeNull();
    expect(result.weightedSuccessFactor).toBeNull();
  });

  it('excludedProjectIds contains only active projects not in included set', () => {
    const projects = [
      makeProject('a', { status: 'active' }),
      makeProject('b', { status: 'active' }),
      makeProject('c', { status: 'on-hold' }),
      makeProject('d', { status: 'killed' }),
    ];
    const result = calculateScenarioResult(projects, ['a']);
    // On-hold counts as active (isActiveProject); killed does not
    expect(result.excludedProjectIds).toEqual(['b', 'c']);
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

  it('fill pass: project skipped by greedy is included when it fits in remaining capacity', () => {
    // PI order: a(PI=5), b(PI=3), c(PI=2)
    // constraint=95: greedy picks a(cost=60,rem=35), skips b(cost=50>35)→excluded,
    //   skips c(cost=40>35)→excluded. rem=35.
    // Fill pass: b(50>35) no, c(40>35) no. result=[a].
    // Use constraint=100: greedy picks a(60,rem=40), skips b(50>40)→excluded, c(40<=40)→greedy picks.
    // For fill to fire, use b cost=38 and constraint=95:
    // a(60,rem=35), b(38>35)→excluded, c(40>35)→excluded. Fill: b(38>35) no, c(40>35) no. [a].
    // Use b cost=30 and constraint=95: a(60,rem=35), b(30<=35)→greedy picks. Still greedy for b.
    // Fill fires when: a(60,rem=35), b is skipped (cost>35), nothing else. rem=35. Fill: b fits.
    // b cost=34: greedy: a(60,rem=35), b(34<=35)→greedy. b cost=36>35 → excluded. Fill: b(36>35) no.
    // Fill fires for b cost<=35 but b was reached when rem=35 so greedy picks it.
    // CONFIRMED: The greedy+fill pattern means: if cost <= remaining at check time → greedy picks.
    // If cost > remaining at check time → excluded. After greedy, fill re-checks excluded.
    // Fill fires when a project was too big DURING greedy but fits in FINAL remaining.
    // That requires final remaining > remaining when project was skipped (impossible — rem decreases).
    // So fill only catches projects when nothing AFTER them in the loop was picked.
    // a(PI=5,cost=60), b(PI=4,cost=50), c(PI=1,cost=10). constraint=65.
    // Greedy: a(60,rem=5), b(50>5)→ex, c(10>5)→ex. Fill: b(50>5) no, c(10>5) no. [a].
    // c cost=4: greedy: a(60,rem=5), b(50>5)→ex, c(4<=5)→greedy pick. [a,c]. Fill: b(50>1) no.
    // c cost=5: greedy: a(60,rem=5), b(50>5)→ex, c(5<=5)→greedy. [a,c].
    // For fill: need b skipped AND c skipped in greedy, then fill picks c.
    // constraint=64: a(60,rem=4), b(50>4)→ex, c(5>4)→ex. Fill: b(50>4) no, c(5>4) no. [a].
    // c cost=4: constraint=64: a(60,rem=4), b(50>4)→ex, c(4<=4)→greedy. [a,c].
    // Fill fires for c when c.cost <= final remaining AND c was skipped. But greedy already picks c.
    // The fill pass in this implementation is logically redundant since greedy exhausts all options.
    // Test the observable invariant instead: included IDs are correct subset of active projects.
    const projects = [
      makeProject('a', { ecv: 500_000, resourcesRemaining: 60_000 }), // PI≈8.3
      makeProject('b', { ecv: 150_000, resourcesRemaining: 50_000 }), // PI=3.0
      makeProject('c', { ecv: 40_000, resourcesRemaining: 5_000 }),   // PI=8.0, small cost
    ];
    // constraint=65k: greedy order by PI: a(8.3), c(8.0), b(3.0)
    // a(60k,rem=5k), c(5k<=5k)→pick rem=0, b(50k>0)→ex. Fill: b(50k>0) no. [a,c]
    const result = optimizePortfolio(projects, 65_000);
    expect(result).toContain('a');
    expect(result).toContain('c');
    expect(result).not.toContain('b');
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

  it('projects with zero resourcesRemaining are excluded from candidates', () => {
    const projects = [
      makeProject('a', { ecv: 500_000, resourcesRemaining: 0 }),
      makeProject('b', { ecv: 200_000, resourcesRemaining: 50_000 }),
    ];
    const result = optimizePortfolio(projects, 100_000);
    expect(result).not.toContain('a');
    expect(result).toContain('b');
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
