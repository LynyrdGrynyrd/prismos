import { describe, it, expect, vi } from 'vitest';
import { calculateProjectTtm, calculatePortfolioTtm, formatMonths, projectStart } from '../time-to-market';
import {
  PHASE2_FIXTURE_PROJECTS,
  COMPLETED_HIT_PROJECT,
} from '@/composition/testing/fixtures/phase2-projects';
import type { PrismProject } from '../prism-project';
import { applyPatch } from '@/shared/lib/patch';
import type { Patch } from '@/shared/lib/patch';

function makeProject(overrides: Patch<PrismProject>): PrismProject {
  return applyPatch({ ...COMPLETED_HIT_PROJECT, id: 'test-id' }, overrides);
}

describe('calculateProjectTtm', () => {
  it('project with both dates → correct actualDays', () => {
    const p = makeProject({
      id: 'c1',
      createdAt: '2023-01-01T00:00:00Z',
      actualLaunchDate: '2024-01-01',
      targetLaunchDate: '2023-12-01',
    });
    const result = calculateProjectTtm(p);
    expect(result.actualDays).not.toBeNull();
    expect(result.actualDays!).toBeGreaterThan(360);
    expect(result.actualDays!).toBeLessThan(370);
  });

  it('project with both dates → correct projectedDays', () => {
    const p = makeProject({
      id: 'c2',
      createdAt: '2023-01-01T00:00:00Z',
      targetLaunchDate: '2023-07-01',
      actualLaunchDate: '2023-08-01',
    });
    const result = calculateProjectTtm(p);
    expect(result.projectedDays).not.toBeNull();
    // ~181 days from Jan 1 to Jul 1
    expect(result.projectedDays!).toBeGreaterThan(178);
    expect(result.projectedDays!).toBeLessThan(184);
  });

  it('missing actualLaunchDate → actualDays=null, slippageDays=null', () => {
    const p = makeProject({
      id: 'no-actual',
      actualLaunchDate: undefined,
      targetLaunchDate: '2025-12-01',
    });
    const result = calculateProjectTtm(p);
    expect(result.actualDays).toBeNull();
    expect(result.slippageDays).toBeNull();
  });

  it('missing targetLaunchDate → projectedDays=null', () => {
    const p = makeProject({
      id: 'no-target',
      targetLaunchDate: undefined,
      actualLaunchDate: '2024-06-01',
    });
    const result = calculateProjectTtm(p);
    expect(result.projectedDays).toBeNull();
  });

  it('both dates missing → all null', () => {
    const p = makeProject({
      id: 'no-dates',
      actualLaunchDate: undefined,
      targetLaunchDate: undefined,
    });
    const result = calculateProjectTtm(p);
    expect(result.actualDays).toBeNull();
    expect(result.projectedDays).toBeNull();
    expect(result.slippageDays).toBeNull();
  });

  it('slippageDays is positive when project launched late', () => {
    const p = makeProject({
      id: 'late',
      createdAt: '2023-01-01T00:00:00Z',
      targetLaunchDate: '2024-01-01', // expected 365 days
      actualLaunchDate: '2024-04-10', // ~100 days late
    });
    const result = calculateProjectTtm(p);
    expect(result.slippageDays).not.toBeNull();
    expect(result.slippageDays!).toBeGreaterThan(90);
  });

  it('slippageDays is negative or zero when project launched early', () => {
    const p = makeProject({
      id: 'early',
      createdAt: '2023-01-01T00:00:00Z',
      targetLaunchDate: '2024-04-10',
      actualLaunchDate: '2024-01-01', // launched early
    });
    const result = calculateProjectTtm(p);
    expect(result.slippageDays).not.toBeNull();
    expect(result.slippageDays!).toBeLessThan(0);
  });

  it('counts from the start date someone entered, not from the day the record was made', () => {
    const p = makeProject({
      startDate: '2023-01-01',
      createdAt: '2026-12-24T09:00:00Z',
      targetLaunchDate: '2024-12-01',
      actualLaunchDate: '2025-01-01',
    });
    expect(projectStart(p)).toBe('2023-01-01');
    expect(calculateProjectTtm(p)).toMatchObject({ actualDays: 731, projectedDays: 700, slippageDays: 31 });
  });

  it('has no duration, never a negative one, for a launch before the start; the slip against the target stands', () => {
    const p = makeProject({
      startDate: undefined,
      createdAt: '2026-12-24T09:00:00Z',
      targetLaunchDate: '2025-05-01',
      actualLaunchDate: '2025-06-02',
    });
    expect(calculateProjectTtm(p)).toMatchObject({ actualDays: null, projectedDays: null, slippageDays: 32 });
    expect(calculatePortfolioTtm([p])).toMatchObject({ medianActualDays: null, completedTtm: [] });
  });

  it('projectId is preserved in result', () => {
    const result = calculateProjectTtm(COMPLETED_HIT_PROJECT);
    expect(result.projectId).toBe(COMPLETED_HIT_PROJECT.id);
  });
});

describe('calculatePortfolioTtm', () => {
  it("counts a launch due today as upcoming until the user's day ends", () => {
    vi.stubEnv('TZ', 'America/New_York');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-11T01:30:00Z'));
    try {
      const dueToday = makeProject({ id: 'due', targetLaunchDate: '2026-12-10', actualLaunchDate: undefined });
      expect(calculatePortfolioTtm([dueToday]).upcomingLaunches.map((p) => p.id)).toEqual(['due']);
    } finally {
      vi.useRealTimers();
      vi.unstubAllEnvs();
    }
  });

  it('empty portfolio → medianActualDays=null, empty arrays', () => {
    const result = calculatePortfolioTtm([]);
    expect(result.medianActualDays).toBeNull();
    expect(result.completedTtm).toHaveLength(0);
    expect(result.upcomingLaunches).toHaveLength(0);
  });

  it('single completed project → correct median', () => {
    const p = makeProject({
      id: 's1',
      createdAt: '2022-01-01T00:00:00Z',
      actualLaunchDate: '2023-01-01',
    });
    const result = calculatePortfolioTtm([p]);
    expect(result.medianActualDays).not.toBeNull();
    expect(result.medianActualDays!).toBeGreaterThan(364);
  });

  it('two completed projects → median is average of two values', () => {
    const p1 = makeProject({
      id: 'm1',
      createdAt: '2023-01-01T00:00:00Z',
      actualLaunchDate: '2023-04-11', // ~100 days
    });
    const p2 = makeProject({
      id: 'm2',
      createdAt: '2023-01-01T00:00:00Z',
      actualLaunchDate: '2023-07-20', // ~200 days
    });
    const result = calculatePortfolioTtm([p1, p2]);
    expect(result.medianActualDays).not.toBeNull();
    expect(result.medianActualDays!).toBeCloseTo(150, 5);
  });

  it('projects without actualLaunchDate are excluded from completedTtm', () => {
    const p = makeProject({ id: 'no-launch', actualLaunchDate: undefined });
    const result = calculatePortfolioTtm([p]);
    expect(result.completedTtm).toHaveLength(0);
    expect(result.medianActualDays).toBeNull();
  });

  it('fixture data runs without throwing', () => {
    expect(() => calculatePortfolioTtm(PHASE2_FIXTURE_PROJECTS)).not.toThrow();
  });

  it('fixture data includes completed project in completedTtm', () => {
    const result = calculatePortfolioTtm(PHASE2_FIXTURE_PROJECTS);
    expect(result.completedTtm.length).toBeGreaterThanOrEqual(1);
    expect(result.medianActualDays).not.toBeNull();
  });

  it('benchmarkFasterPercent is always defined', () => {
    const result = calculatePortfolioTtm(PHASE2_FIXTURE_PROJECTS);
    expect(result.benchmarkFasterPercent).toBeDefined();
    expect(typeof result.benchmarkFasterPercent).toBe('number');
  });

  it('upcomingLaunches only includes future targetLaunchDate with no actualLaunchDate', () => {
    const futureDate = new Date(Date.now() + 90 * 86_400_000).toISOString().slice(0, 10);
    const p = makeProject({
      id: 'upcoming',
      targetLaunchDate: futureDate,
      actualLaunchDate: undefined,
      status: 'active',
    });
    const result = calculatePortfolioTtm([p]);
    expect(result.upcomingLaunches).toHaveLength(1);
    expect(result.upcomingLaunches[0]!.id).toBe('upcoming');
  });
});

describe('formatMonths', () => {
  it.each([
    [0, 'Under a month'],
    [14, 'Under a month'],
    [20, '1 month'],
    [45, '1 month'],
    [365, '12 months'],
    [689, '23 months'],
  ])('%i days is %s', (days, text) => {
    expect(formatMonths(days)).toBe(text);
  });
});
