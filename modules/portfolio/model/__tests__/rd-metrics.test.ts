import { describe, it, expect } from 'vitest';
import {
  calculateKillRate,
  calculateHitRate,
  calculateOnTimeGateRate,
  calculateRdIntensity,
  calculateMedianCycleTime,
  calculateRdMetrics,
} from '../rd-metrics';
import {
  PHASE2_FIXTURE_PROJECTS,
  COMPLETED_HIT_PROJECT,
} from '@/composition/testing/fixtures/phase2-projects';
import type { PrismProject } from '@/modules/projects/model';
import { applyPatch } from '@/shared/lib/patch';
import type { Patch } from '@/shared/lib/patch';

// Minimal project factory
function makeProject(overrides: Patch<PrismProject>): PrismProject {
  return applyPatch({ ...COMPLETED_HIT_PROJECT, id: 'test-id' }, overrides);
}

describe('calculateKillRate', () => {
  it('returns 0 for empty portfolio', () => {
    expect(calculateKillRate([])).toBe(0);
  });

  it('returns 1.0 when all projects are killed', () => {
    const projects = [
      makeProject({ id: 'k1', status: 'killed' }),
      makeProject({ id: 'k2', status: 'killed' }),
    ];
    expect(calculateKillRate(projects)).toBe(1.0);
  });

  it('returns correct fraction for mixed portfolio', () => {
    // 1 killed, 1 completed, 2 active = 1/4
    const projects = [
      makeProject({ id: 'k', status: 'killed' }),
      makeProject({ id: 'c', status: 'completed' }),
      makeProject({ id: 'a1', status: 'active' }),
      makeProject({ id: 'a2', status: 'active' }),
    ];
    expect(calculateKillRate(projects)).toBeCloseTo(0.25);
  });

  it('counts on-hold and red-flag as active (not killed)', () => {
    const projects = [
      makeProject({ id: 'oh', status: 'on-hold' }),
      makeProject({ id: 'rf', status: 'red-flag' }),
    ];
    // 0 killed, 2 active → rate = 0
    expect(calculateKillRate(projects)).toBe(0);
  });

  it('uses fixture data without throwing', () => {
    const rate = calculateKillRate(PHASE2_FIXTURE_PROJECTS);
    // 1 killed out of 8 total
    expect(rate).toBeGreaterThan(0);
    expect(rate).toBeLessThanOrEqual(1);
  });
});

describe('calculateHitRate', () => {
  it('returns null when no post-launch reviews exist', () => {
    expect(calculateHitRate([])).toBeNull();
    expect(calculateHitRate([makeProject({ id: 'a', status: 'active', postLaunchReviewComplete: false })])).toBeNull();
  });

  it('returns correct fraction when reviews exist', () => {
    const projects = [
      makeProject({ id: 'h1', postLaunchReviewComplete: true, hitRateMet: true }),
      makeProject({ id: 'h2', postLaunchReviewComplete: true, hitRateMet: true }),
      makeProject({ id: 'h3', postLaunchReviewComplete: true, hitRateMet: false }),
    ];
    expect(calculateHitRate(projects)).toBeCloseTo(2 / 3);
  });

  it('returns 0 when all reviewed projects missed targets', () => {
    const projects = [
      makeProject({ id: 'm1', postLaunchReviewComplete: true, hitRateMet: false }),
    ];
    expect(calculateHitRate(projects)).toBe(0);
  });

  it('fixture includes one completed+reviewed hit project', () => {
    const rate = calculateHitRate(PHASE2_FIXTURE_PROJECTS);
    expect(rate).not.toBeNull();
    expect(rate).toBe(1.0); // only COMPLETED_HIT_PROJECT has postLaunchReviewComplete=true
  });
});

describe('calculateOnTimeGateRate', () => {
  it('returns null when no gate date data available', () => {
    expect(calculateOnTimeGateRate([])).toBeNull();
    expect(calculateOnTimeGateRate([makeProject({ id: 'a', projectedGateDates: undefined })])).toBeNull();
  });

  it('returns null when project lacks stageChangedAt', () => {
    const p = makeProject({
      id: 'x',
      projectedGateDates: { '3': '2025-06-01' },
      gateNumber: 3,
      stageChangedAt: undefined,
    });
    expect(calculateOnTimeGateRate([p])).toBeNull();
  });

  it('returns 1.0 when gate arrived on time', () => {
    const p = makeProject({
      id: 'ot',
      gateNumber: 3,
      stageChangedAt: '2025-01-15T08:00:00Z',
      projectedGateDates: { '3': '2025-02-01' }, // arrived before projected
    });
    expect(calculateOnTimeGateRate([p])).toBe(1.0);
  });

  it('returns 0 when gate arrived late', () => {
    const p = makeProject({
      id: 'late',
      gateNumber: 3,
      stageChangedAt: '2025-03-15T08:00:00Z',
      projectedGateDates: { '3': '2025-02-01' }, // arrived after projected
    });
    expect(calculateOnTimeGateRate([p])).toBe(0);
  });

  it('skips gates the project has not yet reached', () => {
    // gateNumber=2, but projectedGateDates has gate 3 — gate 3 should be skipped
    const p = makeProject({
      id: 'skip',
      gateNumber: 2,
      stageChangedAt: '2025-01-01T00:00:00Z',
      projectedGateDates: { '3': '2025-06-01' },
    });
    expect(calculateOnTimeGateRate([p])).toBeNull();
  });

  it('fixture data runs without throwing', () => {
    expect(() => calculateOnTimeGateRate(PHASE2_FIXTURE_PROJECTS)).not.toThrow();
  });
});

describe('calculateRdIntensity', () => {
  it('returns null when portfolioRevenue is 0', () => {
    expect(calculateRdIntensity(500_000, 0)).toBeNull();
  });

  it('returns correct ratio for positive inputs', () => {
    expect(calculateRdIntensity(1_000_000, 20_000_000)).toBeCloseTo(0.05);
  });

  it('handles large intensity values', () => {
    expect(calculateRdIntensity(5_000_000, 10_000_000)).toBeCloseTo(0.5);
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
  it('populates all fields from fixture data', () => {
    const metrics = calculateRdMetrics(PHASE2_FIXTURE_PROJECTS, 50_000_000, 3_000_000);
    expect(metrics.killRate).toBeGreaterThanOrEqual(0);
    expect(metrics.killRate).toBeLessThanOrEqual(1);
    expect(metrics.hitRate).not.toBeNull();
    expect(metrics.activeCount).toBeGreaterThan(0);
    expect(metrics.killedCount).toBe(1);
    expect(metrics.launchedCount).toBe(1);
    expect(metrics.rdIntensity).toBeCloseTo(0.06);
    expect(metrics.cycleTime).not.toBeNull();
  });

  it('returns zeroed counts for empty portfolio', () => {
    const metrics = calculateRdMetrics([], 0, 0);
    expect(metrics.killRate).toBe(0);
    expect(metrics.hitRate).toBeNull();
    expect(metrics.onTimeGateRate).toBeNull();
    expect(metrics.cycleTime).toBeNull();
    expect(metrics.rdIntensity).toBeNull();
    expect(metrics.activeCount).toBe(0);
    expect(metrics.killedCount).toBe(0);
    expect(metrics.launchedCount).toBe(0);
  });
});
