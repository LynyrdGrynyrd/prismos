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
  calculateBucketAllocation,
  rankByProductivityIndex,
  detectPipelineGridlock,
  calculateGateHealth,
  buildEcvTimeSeries,
  generateBubbleChartData,
  generatePortfolioKpis,
  calculateEcvByEndMarket,
  calculateOkrCoverage,
} from '../portfolio-analytics';
import type { PrismProject } from '@/modules/projects/model';
import type { StrategicBucket } from '../prism-portfolio';
import type { IdeaModel } from '@/modules/ideas/model';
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
    gateDecisions?: PrismProject['gateDecisions'];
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
    gateDecisions = [],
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
    gateDecisions,
    tags: [],
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2025-01-01T00:00:00Z',
  };
}

function makeBucket(id: string, name: string, targetPercent: number): StrategicBucket {
  return { id, name, targetAllocationPercent: targetPercent, color: '#000000' };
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
// 1. calculateBucketAllocation
// ---------------------------------------------------------------------------

describe('calculateBucketAllocation', () => {
  const buckets = [
    makeBucket('b1', 'Incremental', 70),
    makeBucket('b2', 'Adjacent', 20),
    makeBucket('b3', 'Transformational', 10),
  ];

  // When no ECV exists yet (all Gate 1), shares fall back to counts. They must use the
  // same denominator as the ECV shares: projects in a bucket, not every active project.
  it('count fallback shares add up to 100% when some projects fit no bucket', () => {
    const projects = [
      makeProject('i1', { innovationType: 'incremental', ecv: 0 }),
      makeProject('a1', { innovationType: 'adjacent', ecv: 0 }),
      makeProject('r1', { innovationType: 'radical', ecv: 0 }),
    ];
    const result = calculateBucketAllocation(projects, buckets);
    const total = result.reduce((sum, r) => sum + r.actualPercent, 0);
    expect(total).toBeCloseTo(100, 5);
    expect(result.find((r) => r.bucketName === 'Incremental')?.actualPercent).toBeCloseTo(50, 5);
  });

  it('returns one entry per bucket even with empty project list', () => {
    const result = calculateBucketAllocation([], buckets);
    expect(result).toHaveLength(3);
    expect(result.every((r) => r.projectCount === 0)).toBe(true);
    expect(result.every((r) => r.actualPercent === 0)).toBe(true);
  });

  it('ECV-weighted allocation: 1 incremental ($1000 ECV) vs 1 adjacent ($1000 ECV) → 50/50', () => {
    const projects = [
      makeProject('p1', { innovationType: 'incremental', ecv: 1000 }),
      makeProject('p2', { innovationType: 'adjacent', ecv: 1000 }),
    ];
    const result = calculateBucketAllocation(projects, buckets);
    const inc = result.find((r) => r.bucketId === 'b1')!;
    const adj = result.find((r) => r.bucketId === 'b2')!;
    expect(inc.actualPercent).toBeCloseTo(50, 3);
    expect(adj.actualPercent).toBeCloseTo(50, 3);
  });

  it('ECV-weighted allocation: incremental has 3× the ECV of adjacent → 75/25', () => {
    const projects = [
      makeProject('p1', { innovationType: 'incremental', ecv: 3000 }),
      makeProject('p2', { innovationType: 'adjacent', ecv: 1000 }),
    ];
    const result = calculateBucketAllocation(projects, buckets);
    const inc = result.find((r) => r.bucketId === 'b1')!;
    const adj = result.find((r) => r.bucketId === 'b2')!;
    expect(inc.actualPercent).toBeCloseTo(75, 3);
    expect(adj.actualPercent).toBeCloseTo(25, 3);
  });

  it('falls back to count-based allocation when all ECVs are 0', () => {
    const projects = [
      makeProject('p1', { innovationType: 'incremental', ecv: 0 }),
      makeProject('p2', { innovationType: 'incremental', ecv: 0 }),
      makeProject('p3', { innovationType: 'adjacent', ecv: 0 }),
    ];
    const result = calculateBucketAllocation(projects, buckets);
    // 2 incremental out of 3 total active → 66.7%
    const inc = result.find((r) => r.bucketId === 'b1')!;
    const adj = result.find((r) => r.bucketId === 'b2')!;
    expect(inc.actualPercent).toBeCloseTo(66.67, 1);
    expect(adj.actualPercent).toBeCloseTo(33.33, 1);
  });

  it('excludes killed projects from allocation', () => {
    const projects = [
      makeProject('p1', { innovationType: 'incremental', ecv: 1000, status: 'killed' }),
      makeProject('p2', { innovationType: 'adjacent', ecv: 1000 }),
    ];
    const result = calculateBucketAllocation(projects, buckets);
    const inc = result.find((r) => r.bucketId === 'b1')!;
    const adj = result.find((r) => r.bucketId === 'b2')!;
    // Only p2 active → all allocation to adjacent
    expect(inc.actualPercent).toBeCloseTo(0, 3);
    expect(adj.actualPercent).toBeCloseTo(100, 3);
  });

  it('excludes completed projects from allocation', () => {
    const projects = [
      makeProject('p1', { innovationType: 'incremental', ecv: 5000, status: 'completed' }),
      makeProject('p2', { innovationType: 'adjacent', ecv: 1000 }),
    ];
    const result = calculateBucketAllocation(projects, buckets);
    const adj = result.find((r) => r.bucketId === 'b2')!;
    expect(adj.actualPercent).toBeCloseTo(100, 3);
  });

  it('includes on-hold and red-flag projects in active allocation', () => {
    const projects = [
      makeProject('p1', { innovationType: 'incremental', ecv: 1000, status: 'on-hold' }),
      makeProject('p2', { innovationType: 'incremental', ecv: 1000, status: 'red-flag' }),
    ];
    const result = calculateBucketAllocation(projects, buckets);
    const inc = result.find((r) => r.bucketId === 'b1')!;
    expect(inc.projectCount).toBe(2);
    expect(inc.actualPercent).toBeCloseTo(100, 3);
  });

  it('projects whose innovationType does not match any bucket are excluded from totals', () => {
    // 'radical' does not match any of our 3 buckets
    const projects = [
      makeProject('p1', { innovationType: 'radical', ecv: 99999 }),
      makeProject('p2', { innovationType: 'incremental', ecv: 1000 }),
    ];
    const result = calculateBucketAllocation(projects, buckets);
    const inc = result.find((r) => r.bucketId === 'b1')!;
    // radical is excluded from allocation → incremental gets 100%
    expect(inc.actualPercent).toBeCloseTo(100, 3);
  });

  it('targetPercent values are preserved from buckets definition', () => {
    const result = calculateBucketAllocation([], buckets);
    expect(result.find((r) => r.bucketId === 'b1')?.targetPercent).toBe(70);
    expect(result.find((r) => r.bucketId === 'b2')?.targetPercent).toBe(20);
    expect(result.find((r) => r.bucketId === 'b3')?.targetPercent).toBe(10);
  });

  it('totalEcv per bucket is correctly summed', () => {
    const projects = [
      makeProject('p1', { innovationType: 'incremental', ecv: 500 }),
      makeProject('p2', { innovationType: 'incremental', ecv: 300 }),
      makeProject('p3', { innovationType: 'adjacent', ecv: 200 }),
    ];
    const result = calculateBucketAllocation(projects, buckets);
    expect(result.find((r) => r.bucketId === 'b1')?.totalEcv).toBe(800);
    expect(result.find((r) => r.bucketId === 'b2')?.totalEcv).toBe(200);
  });
});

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

  it('null PI (resourcesRemaining=0) ranks last', () => {
    const projects = [
      makeProject('p1', { ecv: 1000, resourcesRemaining: 0 }),    // PI = null
      makeProject('p2', { ecv: 500, resourcesRemaining: 1000 }),  // PI = 0.5
    ];
    const result = rankByProductivityIndex(projects);
    expect(result[0]!.projectId).toBe('p2');
    expect(result[1]!.projectId).toBe('p1');
    expect(result[1]!.pi).toBeNull();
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

  it('two projects with null PI maintain relative order (stable sort)', () => {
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
// 3. detectPipelineGridlock
// ---------------------------------------------------------------------------

describe('detectPipelineGridlock', () => {
  it('returns not overloaded when project list is empty', () => {
    const result = detectPipelineGridlock([], 1000, 'dollars');
    expect(result.overloaded).toBe(false);
    expect(result.killCandidates).toEqual([]);
    expect(result.totalDemand).toBe(0);
  });

  it('returns not overloaded when total demand ≤ available resources', () => {
    const projects = [
      makeProject('p1', { ecv: 500, resourcesRemaining: 400 }),
      makeProject('p2', { ecv: 300, resourcesRemaining: 300 }),
    ];
    const result = detectPipelineGridlock(projects, 1000, 'dollars');
    expect(result.overloaded).toBe(false);
    expect(result.totalDemand).toBe(700);
    expect(result.utilization).toBeCloseTo(0.7, 3);
  });

  it('returns overloaded and identifies kill candidates when demand > supply', () => {
    // 3 projects: total demand = 1500, supply = 1000 → overloaded by 500
    const projects = [
      makeProject('p1', { ecv: 500, resourcesRemaining: 600, pi: 1.0 }),  // highest PI
      makeProject('p2', { ecv: 300, resourcesRemaining: 500, pi: 0.6 }),  // medium PI
      makeProject('p3', { ecv: 100, resourcesRemaining: 400, pi: 0.25 }), // lowest PI → kill first
    ];
    const result = detectPipelineGridlock(projects, 1000, 'dollars');
    expect(result.overloaded).toBe(true);
    expect(result.totalDemand).toBe(1500);
    // Kill p3 (400) → demand = 1100 → still over; kill p2 (500) → demand = 600 → ok
    expect(result.killCandidates).toContain('p3');
    expect(result.killCandidates[0]).toBe('p3');
  });

  it('excludes projects with mismatched resourcesRemainingUnit', () => {
    const projects = [
      makeProject('p1', { ecv: 500, resourcesRemaining: 800, resourcesRemainingUnit: 'dollars' }),
      makeProject('p2', { ecv: 300, resourcesRemaining: 800, resourcesRemainingUnit: 'person-days' }),
    ];
    // Only dollars-unit projects counted vs dollars supply=1000
    const result = detectPipelineGridlock(projects, 1000, 'dollars');
    expect(result.totalDemand).toBe(800);
    expect(result.overloaded).toBe(false);
  });

  it('excludes killed and completed projects from gridlock calculation', () => {
    const projects = [
      makeProject('p1', { status: 'killed', ecv: 500, resourcesRemaining: 2000 }),
      makeProject('p2', { status: 'completed', ecv: 300, resourcesRemaining: 2000 }),
      makeProject('p3', { status: 'active', ecv: 100, resourcesRemaining: 400 }),
    ];
    const result = detectPipelineGridlock(projects, 1000, 'dollars');
    expect(result.totalDemand).toBe(400);
    expect(result.overloaded).toBe(false);
  });

  it('utilization = 0 when availableResources = 0 (guard: utilization uses availableResources as denominator)', () => {
    const projects = [makeProject('p1', { resourcesRemaining: 500 })];
    const result = detectPipelineGridlock(projects, 0, 'dollars');
    // Implementation: utilization = 0 when availableResources <= 0 (division guard)
    // overloaded = totalDemand > 0 (which is true), but killCandidates is empty
    // because availableResources <= 0 short-circuits the kill-candidate calculation
    expect(result.overloaded).toBe(true);
    expect(result.utilization).toBe(0);
    expect(result.killCandidates).toEqual([]);
  });

  it('null-PI projects are killed first (most indefensible)', () => {
    // p2 has productivityIndex=undefined → null PI in gridlock ranking → kill candidate first
    const p2 = { ...makeProject('p2', { ecv: 0, resourcesRemaining: 500 }), financials: applyPatch(makeFinancials(0, 500, 'dollars'), { productivityIndex: undefined }) };
    const projects = [
      makeProject('p1', { ecv: 500, resourcesRemaining: 600, pi: 0.8 }),
      p2,
    ];
    const result = detectPipelineGridlock(projects, 800, 'dollars');
    // total demand = 1100 > supply 800 → overloaded; null-PI p2 kills first
    expect(result.overloaded).toBe(true);
    expect(result.killCandidates[0]).toBe('p2');
  });
});

// ---------------------------------------------------------------------------
// 4. calculateGateHealth
// ---------------------------------------------------------------------------

describe('calculateGateHealth', () => {
  it('returns all zeros for empty project list', () => {
    const result = calculateGateHealth([]);
    expect(result.totalGates).toBe(0);
    expect(result.killRate).toBe(0);
    expect(result.avgMustMeetPassRate).toBe(0);
    expect(result.gatesWithTeeth).toBe(false);
  });

  it('returns zeros when projects have no gate decisions', () => {
    const projects = [makeProject('p1'), makeProject('p2')];
    const result = calculateGateHealth(projects);
    expect(result.totalGates).toBe(0);
    expect(result.gatesWithTeeth).toBe(false);
  });

  it('totalGates = sum of all gate decisions across all projects', () => {
    const p1 = makeProject('p1', {
      gateDecisions: [
        { id: 'g1', projectId: 'p1', gate: 1, date: '2025-01-01', decision: 'go', mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: true, notes: '' },
        { id: 'g2', projectId: 'p1', gate: 2, date: '2025-02-01', decision: 'go', mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: true, notes: '' },
      ],
    });
    const p2 = makeProject('p2', {
      gateDecisions: [
        { id: 'g3', projectId: 'p2', gate: 1, date: '2025-01-01', decision: 'kill', mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: false, notes: '' },
      ],
    });
    const result = calculateGateHealth([p1, p2]);
    expect(result.totalGates).toBe(3);
  });

  it('killRate = (kill + recycle) / total gates', () => {
    const p1 = makeProject('p1', {
      gateDecisions: [
        { id: 'g1', projectId: 'p1', gate: 1, date: '2025-01-01', decision: 'go', mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: true, notes: '' },
        { id: 'g2', projectId: 'p1', gate: 2, date: '2025-02-01', decision: 'kill', mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: false, notes: '' },
        { id: 'g3', projectId: 'p1', gate: 3, date: '2025-03-01', decision: 'recycle', mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: false, notes: '' },
        { id: 'g4', projectId: 'p1', gate: 4, date: '2025-04-01', decision: 'go', mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: true, notes: '' },
      ],
    });
    const result = calculateGateHealth([p1]);
    // 2 kills/recycles out of 4 = 0.50
    expect(result.killRate).toBeCloseTo(0.5, 5);
  });

  it('gatesWithTeeth = true when killRate > 0.20', () => {
    const p1 = makeProject('p1', {
      gateDecisions: [
        { id: 'g1', projectId: 'p1', gate: 1, date: '2025-01-01', decision: 'kill', mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: false, notes: '' },
        { id: 'g2', projectId: 'p1', gate: 2, date: '2025-02-01', decision: 'go', mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: true, notes: '' },
        { id: 'g3', projectId: 'p1', gate: 3, date: '2025-03-01', decision: 'go', mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: true, notes: '' },
        { id: 'g4', projectId: 'p1', gate: 4, date: '2025-04-01', decision: 'go', mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: true, notes: '' },
      ],
    });
    const result = calculateGateHealth([p1]);
    // killRate = 1/4 = 0.25 > 0.20 → gatesWithTeeth
    expect(result.gatesWithTeeth).toBe(true);
  });

  it('gatesWithTeeth = false when killRate ≤ 0.20', () => {
    const p1 = makeProject('p1', {
      gateDecisions: [
        { id: 'g1', projectId: 'p1', gate: 1, date: '2025-01-01', decision: 'kill', mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: false, notes: '' },
        { id: 'g2', projectId: 'p1', gate: 2, date: '2025-02-01', decision: 'go', mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: true, notes: '' },
        { id: 'g3', projectId: 'p1', gate: 3, date: '2025-03-01', decision: 'go', mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: true, notes: '' },
        { id: 'g4', projectId: 'p1', gate: 4, date: '2025-04-01', decision: 'go', mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: true, notes: '' },
        { id: 'g5', projectId: 'p1', gate: 5, date: '2025-05-01', decision: 'go', mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: true, notes: '' },
      ],
    });
    const result = calculateGateHealth([p1]);
    // killRate = 1/5 = 0.20 → NOT > 0.20 → not gatesWithTeeth
    expect(result.gatesWithTeeth).toBe(false);
  });

  it('avgMustMeetPassRate = 0 when no gate decisions have must-meet criteria', () => {
    const p1 = makeProject('p1', {
      gateDecisions: [
        { id: 'g1', projectId: 'p1', gate: 1, date: '2025-01-01', decision: 'go', mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: true, notes: '' },
      ],
    });
    const result = calculateGateHealth([p1]);
    expect(result.avgMustMeetPassRate).toBe(0);
  });

  it('avgMustMeetPassRate: 2 of 3 criteria met = 0.667', () => {
    const p1 = makeProject('p1', {
      gateDecisions: [
        {
          id: 'g1',
          projectId: 'p1',
          gate: 1,
          date: '2025-01-01',
          decision: 'go',
          mustMeetCriteria: [
            { criterion: 'A', met: true },
            { criterion: 'B', met: true },
            { criterion: 'C', met: false },
          ],
          shouldMeetCriteria: [],
          resourcesCommitted: true,
          notes: '',
        },
      ],
    });
    const result = calculateGateHealth([p1]);
    expect(result.avgMustMeetPassRate).toBeCloseTo(2 / 3, 3);
  });
});

// ---------------------------------------------------------------------------
// 5. buildEcvTimeSeries
// ---------------------------------------------------------------------------

describe('buildEcvTimeSeries', () => {
  it('returns empty array when project has no gate decisions', () => {
    const project = makeProject('p1');
    expect(buildEcvTimeSeries(project)).toEqual([]);
  });

  it('returns empty array when no gate decisions have ecvSnapshot', () => {
    const project = makeProject('p1', {
      gateDecisions: [
        { id: 'g1', projectId: 'p1', gate: 1, date: '2025-01-01', decision: 'go', mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: true, notes: '' },
      ],
    });
    expect(buildEcvTimeSeries(project)).toEqual([]);
  });

  it('extracts ECV from gate decisions with ecvSnapshot, sorted by gate ascending', () => {
    const project = makeProject('p1', {
      gateDecisions: [
        {
          id: 'g3', projectId: 'p1', gate: 3, date: '2025-08-01', decision: 'go',
          mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: true, notes: '',
          ecvSnapshot: { gateNumber: 3, capturedAt: '2025-08-01T12:00:00Z', ecv: 1791, formulaVariant: 'gate-specific', inputs: { payoff: 14290, probabilityCommercialSuccess: 0.65, probabilityValidationSuccess: 0.85, probabilityDevelopmentSuccess: 0.70, probabilityFeasibilitySuccess: 1.0, commercializationCost: 2200, validationCost: 900, devCost: 1800, feasibilityCost: 250 } },
        },
        {
          id: 'g2', projectId: 'p1', gate: 2, date: '2025-02-01', decision: 'go',
          mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: true, notes: '',
          ecvSnapshot: { gateNumber: 2, capturedAt: '2025-02-01T12:00:00Z', ecv: 1420, formulaVariant: 'gate-specific', inputs: { payoff: 12800, probabilityCommercialSuccess: 0.65, probabilityValidationSuccess: 0.85, probabilityDevelopmentSuccess: 0.70, probabilityFeasibilitySuccess: 0.80, commercializationCost: 2200, validationCost: 900, devCost: 1800, feasibilityCost: 250 } },
        },
      ],
    });
    const series = buildEcvTimeSeries(project);
    expect(series).toHaveLength(2);
    // sorted by gate ascending → gate 2 first
    expect(series[0]!.gate).toBe(2);
    expect(series[0]!.ecv).toBe(1420);
    expect(series[1]!.gate).toBe(3);
    expect(series[1]!.ecv).toBe(1791);
  });

  it('skips gate decisions where ecvSnapshot.ecv is null', () => {
    const project = makeProject('p1', {
      gateDecisions: [
        {
          id: 'g1', projectId: 'p1', gate: 1, date: '2025-01-01', decision: 'go',
          mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: true, notes: '',
          ecvSnapshot: { gateNumber: 1, capturedAt: '2025-01-01T12:00:00Z', ecv: null as unknown as number, formulaVariant: 'gate-specific', inputs: { payoff: 0, probabilityCommercialSuccess: 0, probabilityValidationSuccess: 0, probabilityDevelopmentSuccess: 0, probabilityFeasibilitySuccess: 0, commercializationCost: 0, validationCost: 0, devCost: 0, feasibilityCost: 0 } },
        },
        {
          id: 'g2', projectId: 'p1', gate: 2, date: '2025-02-01', decision: 'go',
          mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: true, notes: '',
          ecvSnapshot: { gateNumber: 2, capturedAt: '2025-02-01T12:00:00Z', ecv: 500, formulaVariant: 'gate-specific', inputs: { payoff: 5000, probabilityCommercialSuccess: 0.6, probabilityValidationSuccess: 0.8, probabilityDevelopmentSuccess: 0.7, probabilityFeasibilitySuccess: 0.8, commercializationCost: 200, validationCost: 300, devCost: 400, feasibilityCost: 100 } },
        },
      ],
    });
    const series = buildEcvTimeSeries(project);
    // Gate 1 snapshot has null ecv → skipped; Gate 2 → included
    expect(series).toHaveLength(1);
    expect(series[0]!.gate).toBe(2);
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
      calculations: { mainScores: {}, totalScore, ps, psModel: 'lookup' },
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

  it('y = ECV from project financials', () => {
    const project = scored('p1', { ecv: 1791 });
    const result = generateBubbleChartData([project]);
    expect(result[0]!.y).toBe(1791);
  });

  it('size = resourcesRemaining', () => {
    const project = scored('p1', { ecv: 1000, resourcesRemaining: 2700 });
    const result = generateBubbleChartData([project]);
    expect(result[0]!.size).toBe(2700);
  });

  it('color maps known status to specific hex values', () => {
    const active = scored('p1', { status: 'active' });
    const onHold = scored('p2', { status: 'on-hold' });
    const redFlag = scored('p3', { status: 'red-flag' });
    const result = generateBubbleChartData([active, onHold, redFlag]);
    expect(result.find((r) => r.id === 'p1')?.color).toBe('#6B7280');
    expect(result.find((r) => r.id === 'p2')?.color).toBe('#F59E0B');
    expect(result.find((r) => r.id === 'p3')?.color).toBe('#EF4444');
  });

  it('stage and innovationType fields are passed through', () => {
    const project = scored('p1', { innovationType: 'adjacent' });
    const result = generateBubbleChartData([project]);
    expect(result[0]!.stage).toBe('development');
    expect(result[0]!.innovationType).toBe('adjacent');
  });
});

// ---------------------------------------------------------------------------
// 7. generatePortfolioKpis
// ---------------------------------------------------------------------------

describe('generatePortfolioKpis', () => {
  it('returns all zeros for empty projects and ideas', () => {
    const result = generatePortfolioKpis([], []);
    expect(result.activeProjects).toBe(0);
    expect(result.totalPipelineValue).toBe(0);
    expect(result.avgPs).toBe(0);
    expect(result.highRiskCount).toBe(0);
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
    expect(result.activeProjects).toBe(4);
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

  it('avgPs = mean Ps across active projects with PRISM evaluations', () => {
    const makeEval = (ps: number) => ({
      id: `eval-${ps}`,
      projectId: 'p',
      name: 'Eval',
      mode: 'individual' as const,
      raters: [],
      raterScores: [],
      calculations: { mainScores: {}, totalScore: 74, ps, psModel: 'lookup' as const },
      createdAt: '2025-01-01T00:00:00Z',
      updatedAt: '2025-01-01T00:00:00Z',
    });
    const projects = [
      makeProject('p1', { status: 'active', prismEvaluations: [makeEval(60)] }),
      makeProject('p2', { status: 'active', prismEvaluations: [makeEval(80)] }),
    ];
    const result = generatePortfolioKpis(projects, []);
    expect(result.avgPs).toBeCloseTo(70, 3);
  });

  it('avgPs = 0 when no projects have PRISM evaluations', () => {
    const projects = [makeProject('p1'), makeProject('p2')];
    const result = generatePortfolioKpis(projects, []);
    expect(result.avgPs).toBe(0);
  });

  it('highRiskCount = active projects with Ps < 40', () => {
    const makeEval = (ps: number) => ({
      id: `eval-${ps}`,
      projectId: 'p',
      name: 'Eval',
      mode: 'individual' as const,
      raters: [],
      raterScores: [],
      calculations: { mainScores: {}, totalScore: 50, ps, psModel: 'lookup' as const },
      createdAt: '2025-01-01T00:00:00Z',
      updatedAt: '2025-01-01T00:00:00Z',
    });
    const projects = [
      makeProject('p1', { status: 'active', prismEvaluations: [makeEval(35)] }),   // high risk
      makeProject('p2', { status: 'active', prismEvaluations: [makeEval(39)] }),   // high risk
      makeProject('p3', { status: 'active', prismEvaluations: [makeEval(40)] }),   // NOT high risk (=40, not <40)
      makeProject('p4', { status: 'active', prismEvaluations: [makeEval(68)] }),   // not high risk
    ];
    const result = generatePortfolioKpis(projects, []);
    expect(result.highRiskCount).toBe(2);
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
      calculations: { mainScores: {}, totalScore: 74, ps, psModel: 'lookup' as const },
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
      calculations: { mainScores: {}, totalScore: 70, ps: 60, psModel: 'lookup' },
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
    expect(kpis.totalPipelineValue).toBe(500);
  });

  it('calculateBucketAllocation adds nothing to the bucket ECV', () => {
    const buckets = [makeBucket('inc', 'Incremental', 100)];
    const [bucket] = calculateBucketAllocation([makeProject('a', { ecv: 500 }), gateOne('g1')], buckets);
    expect(bucket!.totalEcv).toBe(500);
  });

  it('rankByProductivityIndex gives them no PI', () => {
    const ranked = rankByProductivityIndex([makeProject('a', { ecv: 500 }), gateOne('g1')]);
    expect(ranked.find((r) => r.projectId === 'g1')?.pi).toBeNull();
  });

  it('detectPipelineGridlock gives them no PI, so they are named first', () => {
    const result = detectPipelineGridlock([makeProject('a', { ecv: 500 }), gateOne('g1')], 1500, 'dollars');
    expect(result.killCandidates[0]).toBe('g1');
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

  it('counts the active projects it leaves out: no ECV yet, or no end market', () => {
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

describe('calculateOkrCoverage', () => {
  const okrs = [
    { id: 'okr-a', objective: 'Grow circular sales', keyResults: [] },
    { id: 'okr-b', objective: 'Qualify faster', keyResults: [] },
  ];
  const linked = (id: string, ecv: number | null, okrIds: string[], status?: PrismProject['status']) => {
    const project = makeProject(id, { ecv: ecv ?? 0, status });
    return { ...project, okrIds, financials: { ...project.financials, ecv } };
  };

  it('counts the active projects behind each OKR and sums their ECV, in settings order', () => {
    const coverage = calculateOkrCoverage(
      [
        linked('p1', 3000, ['okr-a']),
        linked('p2', null, ['okr-a', 'okr-gone']),
        linked('p3', 9000, ['okr-b'], 'completed'),
      ],
      okrs,
    );
    expect(coverage).toEqual([
      { okr: okrs[0], projectCount: 2, ecv: 3000 },
      { okr: okrs[1], projectCount: 0, ecv: 0 },
    ]);
  });
});
