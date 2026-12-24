import { describe, it, expect } from 'vitest';
import {
  calculateKillRates,
  calculateHitRate,
  calculateOnTimeGateRate,
  sharePercent,
  spentShareOfRevenue,
  calculateMedianCycleTime,
  calculateRdMetrics,
} from '../rd-metrics';
import {
  PHASE2_FIXTURE_PROJECTS,
  COMPLETED_HIT_PROJECT,
} from '@/composition/testing/fixtures/phase2-projects';
import type { PrismProject } from '@/modules/projects/model';
import type { GateReviewRecord } from '@/modules/gates/model';
import { MATERIALS_GATE_REVIEWS, MATERIALS_PROJECTS } from '@/composition/demo/demo-materials';
import { applyPatch } from '@/shared/lib/patch';
import type { Patch } from '@/shared/lib/patch';

// Minimal project factory
function makeProject(overrides: Patch<PrismProject>): PrismProject {
  return applyPatch({ ...COMPLETED_HIT_PROJECT, id: 'test-id' }, overrides);
}

// Research pass 2026-12-15: one 30-50% band mixed early and late kills. Cooper wants weak projects
// killed before Development and few after; PDI/APQC measure kills among projects entering it.
describe('calculateKillRates: split where Development starts', () => {
  it('counts a kill before Development as early, and one in Development or later as late', () => {
    const projects = [
      makeProject({ id: 'early', status: 'killed', processVariant: 'full', stage: 'business-case', gateNumber: 2 }),
      makeProject({ id: 'late', status: 'killed', processVariant: 'full', stage: 'development', gateNumber: 3 }),
      makeProject({ id: 'dev', status: 'active', processVariant: 'full', stage: 'development', gateNumber: 3 }),
      makeProject({ id: 'scoping', status: 'active', processVariant: 'full', stage: 'scoping', gateNumber: 1 }),
    ];
    // Early: 1 of 4 projects. Late: 1 of the 2 that reached Development.
    expect(calculateKillRates(projects)).toEqual({ beforeDevelopment: { count: 1, of: 4 }, inDevelopment: { count: 1, of: 2 } });
  });

  it('counts a completed project as one that reached Development, whatever stage it ended in', () => {
    const projects = [makeProject({ id: 'done', status: 'completed', processVariant: 'td', stage: 'business-case', gateNumber: 2 })];
    expect(calculateKillRates(projects)).toEqual({ beforeDevelopment: { count: 0, of: 1 }, inDevelopment: { count: 0, of: 1 } });
  });

  it('reads Development from the stage, not the stored gate: a kill at the gate into Development is early', () => {
    // Shaped like the materials demo's Low-Emission Interior Compound: Lite, killed at Gate 3 while
    // still in the business case, with the gate number it was stored with before the per-variant
    // map (owner decision SM-08 keeps it).
    const projects = [makeProject({ id: 'voc', status: 'killed', processVariant: 'lite', stage: 'business-case', gateNumber: 3 })];
    expect(calculateKillRates(projects)).toEqual({ beforeDevelopment: { count: 1, of: 1 }, inDevelopment: { count: 0, of: 0 } });
  });

  it('counts a RAPID project killed in Development as late (RAPID opens it at Gate 2)', () => {
    const projects = [makeProject({ id: 'ai', status: 'killed', trackType: 'ai-adoption', processVariant: 'rapid', stage: 'development', gateNumber: 2 })];
    expect(calculateKillRates(projects)).toEqual({ beforeDevelopment: { count: 0, of: 1 }, inDevelopment: { count: 1, of: 1 } });
  });

  it('counts a launched project as one that reached Development', () => {
    const projects = [makeProject({ id: 'launched', status: 'completed' })];
    expect(calculateKillRates(projects)).toEqual({ beforeDevelopment: { count: 0, of: 1 }, inDevelopment: { count: 0, of: 1 } });
  });

  it('has no late rate until a project reaches Development', () => {
    expect(calculateKillRates([])).toEqual({ beforeDevelopment: { count: 0, of: 0 }, inDevelopment: { count: 0, of: 0 } });
    const scoping = [makeProject({ id: 's', status: 'active', processVariant: 'full', stage: 'scoping', gateNumber: 1 })];
    expect(calculateKillRates(scoping).inDevelopment.of).toBe(0);
  });

  it('reads the materials demo: 1 of 11 killed before Development, none of the 6 that reached it', () => {
    expect(calculateKillRates(MATERIALS_PROJECTS)).toEqual({ beforeDevelopment: { count: 1, of: 11 }, inDevelopment: { count: 0, of: 6 } });
  });
});

describe('calculateHitRate', () => {
  it('counts no launch without a post-launch review', () => {
    expect(calculateHitRate([])).toEqual({ count: 0, of: 0 });
    expect(calculateHitRate([makeProject({ id: 'a', status: 'active', postLaunchReviewComplete: false })])).toEqual({ count: 0, of: 0 });
  });

  it('counts the launches that met their target, of those reviewed', () => {
    const projects = [
      makeProject({ id: 'h1', postLaunchReviewComplete: true, hitRateMet: true }),
      makeProject({ id: 'h2', postLaunchReviewComplete: true, hitRateMet: true }),
      makeProject({ id: 'h3', postLaunchReviewComplete: true, hitRateMet: false }),
    ];
    expect(calculateHitRate(projects)).toEqual({ count: 2, of: 3 });
  });

  it('counts a reviewed launch that missed its target', () => {
    const projects = [
      makeProject({ id: 'm1', postLaunchReviewComplete: true, hitRateMet: false }),
    ];
    expect(calculateHitRate(projects)).toEqual({ count: 0, of: 1 });
  });

  it('fixture includes one completed+reviewed hit project', () => {
    // Only COMPLETED_HIT_PROJECT has postLaunchReviewComplete=true.
    expect(calculateHitRate(PHASE2_FIXTURE_PROJECTS)).toEqual({ count: 1, of: 1 });
  });
});

describe('calculateOnTimeGateRate', () => {
  const TODAY = '2026-12-09';
  const demo = (id: string): PrismProject => MATERIALS_PROJECTS.find((p) => p.id === id)!;
  const review = (
    projectId: string,
    gateNumber: number,
    reviewDate: string,
    decision: GateReviewRecord['decision'] = 'go',
  ): GateReviewRecord => ({ ...MATERIALS_GATE_REVIEWS[0]!, id: `gr-${projectId}-${gateNumber}-${reviewDate}`, projectId, gateNumber, reviewDate, decision });

  it('counts no gate without a projected date', () => {
    expect(calculateOnTimeGateRate([], [], TODAY)).toEqual({ count: 0, of: 0 });
    expect(calculateOnTimeGateRate([makeProject({ id: 'a', projectedGateDates: undefined })], [], TODAY)).toEqual({ count: 0, of: 0 });
  });

  it('dates arrival at a gate by its Go or Conditional Go: HFFR is on time at Gate 3 and late at Gate 4', () => {
    // Gate 3 Go on 2025-12-10 (projected 2025-12-15); Gate 4 Conditional Go on 2026-08-12 (projected 2026-08-01).
    expect(calculateOnTimeGateRate([demo('proj-hffr-pa6')], MATERIALS_GATE_REVIEWS, TODAY)).toEqual({ count: 1, of: 2 });
  });

  it('counts a gate not reached by its projected date as late', () => {
    // Chemically recycled PE: Gate 3 Conditional Go on 2026-02-24; Gate 4, projected 2026-11-30, not reached.
    const chem = { ...demo('proj-chem-recycled-pe'), projectedGateDates: { '3': '2026-03-01', '4': '2026-11-30' } };

    expect(calculateOnTimeGateRate([chem], MATERIALS_GATE_REVIEWS, TODAY)).toEqual({ count: 1, of: 2 });
    expect(calculateOnTimeGateRate([chem], MATERIALS_GATE_REVIEWS, '2026-11-30')).toEqual({ count: 1, of: 1 });
  });

  it('counts arrival on the projected day as on time', () => {
    const p = makeProject({ id: 'day', gateNumber: 3, projectedGateDates: { '3': '2026-02-01' } });
    expect(calculateOnTimeGateRate([p], [review('day', 3, '2026-02-01')], TODAY)).toEqual({ count: 1, of: 1 });
  });

  it('takes the latest Go at a gate the project passed twice', () => {
    const p = makeProject({ id: 'twice', gateNumber: 3, projectedGateDates: { '3': '2026-02-01' } });
    const reviews = [review('twice', 3, '2026-01-10'), review('twice', 3, '2026-03-01')];
    expect(calculateOnTimeGateRate([p], reviews, TODAY)).toEqual({ count: 0, of: 1 });
  });

  it('does not count a Hold, Kill or Recycle as arrival', () => {
    const p = makeProject({ id: 'held', status: 'on-hold', processVariant: 'full', stage: 'business-case', gateNumber: 2, projectedGateDates: { '3': '2026-06-01' } });
    expect(calculateOnTimeGateRate([p], [review('held', 3, '2026-05-01', 'hold')], TODAY)).toEqual({ count: 0, of: 1 });
  });

  it("reads only the project's own reviews", () => {
    const p = makeProject({ id: 'mine', gateNumber: 3, projectedGateDates: { '3': '2026-02-01' } });
    expect(calculateOnTimeGateRate([p], [review('other', 3, '2026-01-01')], TODAY)).toEqual({ count: 0, of: 0 });
  });

  it('skips a gate passed with no Go recorded, a gate still ahead, and the unreached gates of killed or completed projects', () => {
    const passedUnrecorded = makeProject({ id: 'legacy', status: 'active', processVariant: 'full', stage: 'development', gateNumber: 3, projectedGateDates: { '3': '2026-01-01' } });
    const ahead = makeProject({ id: 'ahead', status: 'active', processVariant: 'full', stage: 'business-case', gateNumber: 2, projectedGateDates: { '3': '2027-01-01' } });
    const killed = makeProject({ id: 'killed', status: 'killed', processVariant: 'full', stage: 'business-case', gateNumber: 2, projectedGateDates: { '3': '2026-01-01' } });
    const completed = makeProject({ id: 'done', status: 'completed', gateNumber: 2, projectedGateDates: { '3': '2026-01-01' } });

    expect(calculateOnTimeGateRate([passedUnrecorded, ahead, killed, completed], [], TODAY)).toEqual({ count: 0, of: 0 });
  });

  it('reads a gate as passed from the stage, not from a gate number stored before the stage map', () => {
    // Long-Glass PP is in Scoping with a stored Gate 2 (owner decision SM-08) and no Gate 2 Go:
    // its Gate 2, projected for 2026-06-30, is missed.
    expect(calculateOnTimeGateRate([demo('proj-long-glass-pp')], MATERIALS_GATE_REVIEWS, '2026-12-15')).toEqual({ count: 0, of: 1 });
    expect(calculateOnTimeGateRate(MATERIALS_PROJECTS, MATERIALS_GATE_REVIEWS, '2026-12-15')).toEqual({ count: 3, of: 9 });
  });

  it('fixture data runs without throwing', () => {
    expect(() => calculateOnTimeGateRate(PHASE2_FIXTURE_PROJECTS, [], TODAY)).not.toThrow();
  });
});

describe('spentShareOfRevenue', () => {
  const spending = (actualCostByStage?: Record<string, number>) => {
    const { actualCostByStage: _none, ...financials } = COMPLETED_HIT_PROJECT.financials;
    return makeProject({ financials: { ...financials, ...(actualCostByStage && { actualCostByStage }) } });
  };

  it('adds what every stage of every project has spent, over the revenue', () => {
    const projects = [spending({ development: 3_000_000, testing: 500_000 }), spending({ development: 1_000_000 }), spending()];
    expect(spentShareOfRevenue(projects, 10_000_000)).toBeCloseTo(0.45);
  });

  it('has no share when no spend or no revenue is entered', () => {
    expect(spentShareOfRevenue([spending(), spending({ development: 0 })], 10_000_000)).toBeNull();
    expect(spentShareOfRevenue([spending({ development: 1 })], 0)).toBeNull();
  });
});

describe('sharePercent', () => {
  it('is the whole percent, and nothing with no cases', () => {
    expect(sharePercent({ count: 2, of: 3 })).toBe(67);
    expect(sharePercent({ count: 0, of: 0 })).toBeNull();
  });
});

describe('calculateMedianCycleTime', () => {
  it('returns null when no completed projects with actualLaunchDate', () => {
    expect(calculateMedianCycleTime([])).toBeNull();
    expect(calculateMedianCycleTime([makeProject({ id: 'a', status: 'active', actualLaunchDate: undefined })])).toBeNull();
  });

  it('returns correct days for a single completed project', () => {
    const p = makeProject({
      id: 'c1',
      status: 'completed',
      createdAt: '2023-01-01T00:00:00Z',
      actualLaunchDate: '2024-01-01',
    });
    const result = calculateMedianCycleTime([p]);
    // 2023 is not a leap year, so 365 days
    expect(result).toBeCloseTo(365, 0);
  });

  it('returns median for odd number of completed projects', () => {
    const base = '2023-01-01T00:00:00Z';
    const projects = [
      makeProject({ id: 'c1', status: 'completed', createdAt: base, actualLaunchDate: '2023-04-11' }), // ~100 days
      makeProject({ id: 'c2', status: 'completed', createdAt: base, actualLaunchDate: '2023-07-20' }), // ~200 days
      makeProject({ id: 'c3', status: 'completed', createdAt: base, actualLaunchDate: '2023-10-28' }), // ~300 days
    ];
    const result = calculateMedianCycleTime(projects);
    expect(result).not.toBeNull();
    expect(result!).toBeCloseTo(200, 5);
  });

  it('returns median for even number of completed projects', () => {
    const base = '2023-01-01T00:00:00Z';
    const projects = [
      makeProject({ id: 'e1', status: 'completed', createdAt: base, actualLaunchDate: '2023-04-11' }), // ~100 days
      makeProject({ id: 'e2', status: 'completed', createdAt: base, actualLaunchDate: '2023-07-20' }), // ~200 days
    ];
    const result = calculateMedianCycleTime(projects);
    expect(result).not.toBeNull();
    expect(result!).toBeCloseTo(150, 5);
  });

  it('returns correct result from fixture data', () => {
    const result = calculateMedianCycleTime(PHASE2_FIXTURE_PROJECTS);
    // Only COMPLETED_HIT_PROJECT qualifies (actualLaunchDate set)
    expect(result).not.toBeNull();
    expect(result!).toBeGreaterThan(0);
  });
});

describe('calculateRdMetrics rollup', () => {
  it('gives each rate with the cases it rests on', () => {
    expect(calculateRdMetrics(MATERIALS_PROJECTS, MATERIALS_GATE_REVIEWS, '2026-12-15')).toEqual({
      killRates: { beforeDevelopment: { count: 1, of: 11 }, inDevelopment: { count: 0, of: 6 } },
      hitRate: { count: 1, of: 1 },
      onTimeGateRate: { count: 3, of: 9 },
    });
  });
});
