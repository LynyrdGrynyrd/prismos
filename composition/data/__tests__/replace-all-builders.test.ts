import { describe, expect, it } from 'vitest';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { csvSnapshot, demoSnapshot, emptySnapshot, jsonSnapshot } from '../replace-all-snapshot';

// Every button that replaces all data builds its snapshot here (knot 4 of docs/knots.md).
const [demo] = DEMO_SETS;
const settings = { ...demo.portfolio.settings, okrs: [] };

describe('replace-all snapshot builders', () => {
  it('a demo set brings its projects, ideas, portfolio, gate reviews, objectives and scorecards, and no reviews or scenarios', () => {
    expect(demoSnapshot(demo)).toEqual({
      projects: demo.projects,
      ideas: demo.ideas,
      portfolio: demo.portfolio,
      gateReviews: demo.gateReviews,
      postLaunchReviews: [],
      scenarios: [],
      objectives: demo.objectives,
      scorecards: demo.scorecards,
    });
  });

  it('empty keeps the buckets and gate templates and drops the OKRs and every record', () => {
    const snapshot = emptySnapshot(settings);
    expect(snapshot.portfolio.settings).not.toHaveProperty('okrs');
    expect(snapshot.portfolio.strategicBuckets).toEqual(settings.strategicBuckets);
    expect([snapshot.projects, snapshot.ideas, snapshot.gateReviews, snapshot.postLaunchReviews, snapshot.scenarios, snapshot.objectives]).toEqual([[], [], [], [], [], []]);
    expect(snapshot).not.toHaveProperty('scorecards');
  });

  it("CSV keeps the objectives under the current portfolio id and leaves the scorecards to the snapshot's default", () => {
    const snapshot = csvSnapshot(demo.projects, 'p-1', settings, demo.objectives);
    expect(snapshot.portfolio.id).toBe('p-1');
    expect(snapshot.objectives).toBe(demo.objectives);
    expect(snapshot).not.toHaveProperty('scorecards');
  });

  it('JSON takes the file whole, with an empty portfolio when it has none', () => {
    const data = { projects: demo.projects, ideas: [], portfolio: null, gateReviews: [], postLaunchReviews: [], scenarios: [], objectives: [], scorecards: [] };
    expect(jsonSnapshot(data, settings).portfolio.name).toBe('PrismOS Portfolio');
    expect(jsonSnapshot({ ...data, portfolio: demo.portfolio }, settings).portfolio).toBe(demo.portfolio);
  });

  it("folds an older file's analytics into the portfolio settings it brings (D-20)", () => {
    const data = { projects: [], ideas: [], portfolio: demo.portfolio, gateReviews: [], postLaunchReviews: [], scenarios: [], objectives: [], scorecards: [] };
    const analytics = { portfolioRevenue: 40_000_000, gridlockThreshold: 12 };
    expect(jsonSnapshot({ ...data, analytics }, settings).portfolio.settings).toMatchObject(analytics);
    expect(jsonSnapshot({ ...data, portfolio: null, analytics }, settings).portfolio.settings).toMatchObject(analytics);
    // A file whose settings hold them already keeps its own.
    const own = { ...demo.portfolio, settings: { ...demo.portfolio.settings, portfolioRevenue: 1, gridlockThreshold: 2 } };
    expect(jsonSnapshot({ ...data, portfolio: own, analytics }, settings).portfolio.settings).toMatchObject({ portfolioRevenue: 1, gridlockThreshold: 2 });
  });
});
