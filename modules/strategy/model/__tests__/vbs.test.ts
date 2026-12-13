import { describe, expect, it } from 'vitest';
import {
  VBS_FACTORS,
  VBS_ITEM_IDS,
  vbsBand,
  vbsDisagreements,
  vbsFactorScore,
  vbsGatekeeperMeans,
  vbsScoredCount,
  vbsTotal,
} from '../vbs';
import { teamScoresVisible, type ScorecardScores, type ScoringRater } from '../scorecard-raters';

const all = (score: number): ScorecardScores => Object.fromEntries(VBS_ITEM_IDS.map((id) => [id, score]));

describe('VBS weights (Cooper & Sommer 2023, Table 2)', () => {
  it('has 2, 2 and 6 items, with S and R weights summing to 1 and W to 0.999 as printed', () => {
    expect(VBS_FACTORS.map((factor) => factor.items.length)).toEqual([2, 2, 6]);
    const sums = VBS_FACTORS.map((factor) => factor.items.reduce((sum, item) => sum + item.weight, 0));
    expect(sums[0]).toBeCloseTo(1, 10);
    expect(sums[1]).toBeCloseTo(1, 10);
    expect(sums[2]).toBeCloseTo(0.999, 10);
  });
});

describe('vbsTotal', () => {
  it('gives 99.97 for all tens, the printed weights as they are', () => {
    expect(vbsTotal(all(10))).toBeCloseTo(99.97, 2);
  });

  it('gives 0 when one factor is 0: the factors multiply', () => {
    expect(vbsTotal({ ...all(10), S1: 0, S2: 0 })).toBe(0);
  });

  it('gives 62.12 for S items 8 and 8, R items 5 and 5 and every W item 6', () => {
    const scores = { ...all(6), S1: 8, S2: 8, R1: 5, R2: 5 };
    expect(vbsFactorScore('S', scores)).toBeCloseTo(8, 10);
    expect(vbsFactorScore('R', scores)).toBeCloseTo(5, 10);
    expect(vbsFactorScore('W', scores)).toBeCloseTo(5.994, 10);
    // 10 × ∛(8 × 5 × 5.994) = 10 × ∛239.76
    expect(vbsTotal(scores)).toBeCloseTo(62.12, 2);
  });

  it('is null until all ten items are scored, and so is the factor missing one', () => {
    const { W6: _missing, ...nine } = all(7);
    expect(vbsScoredCount(nine)).toBe(9);
    expect(vbsTotal(nine)).toBeNull();
    expect(vbsFactorScore('W', nine)).toBeNull();
    expect(vbsFactorScore('S', nine)).toBe(7);
  });
});

describe('the gatekeepers', () => {
  const gatekeeper = (scores: ScorecardScores): ScoringRater => ({ role: 'gatekeeper', scores });
  const team = (scores: ScorecardScores): ScoringRater => ({ role: 'team', scores });

  it("averages an item once every gatekeeper has scored it, leaving the team's scores out", () => {
    const means = vbsGatekeeperMeans([gatekeeper({ S1: 8, S2: 4 }), gatekeeper({ S1: 6 }), team({ S1: 0, S2: 0, R1: 10 })]);
    // S2 waits for the second gatekeeper; R1 has only a team score.
    expect(means).toEqual({ S1: 7 });
    expect(vbsGatekeeperMeans([team(all(9))])).toEqual({});
  });

  it('gives no total while one gatekeeper is partway through, however complete the others are', () => {
    const { W6: _missing, ...nine } = all(1);
    expect(vbsTotal(vbsGatekeeperMeans([gatekeeper(all(9)), gatekeeper(nine)]))).toBeNull();
    expect(vbsTotal(vbsGatekeeperMeans([gatekeeper(all(9)), gatekeeper({ ...nine, W6: 1 })]))).toBeCloseTo(49.98, 2);
  });

  it('flags an item whose gatekeeper SD is above 2.0, and only that item', () => {
    // S1: 2, 5, 8 → sample SD 3.0; S2: 6, 7, 8 → SD 1.0; R1 from one gatekeeper cannot spread.
    const raters = [gatekeeper({ S1: 2, S2: 6, R1: 0 }), gatekeeper({ S1: 5, S2: 7 }), gatekeeper({ S1: 8, S2: 8 }), team({ S2: 0 })];
    expect(vbsDisagreements(raters)).toEqual(['S1']);
  });

  it('does not flag an SD of exactly 2.0', () => {
    // 4, 6, 8 → sample SD 2.0
    expect(vbsDisagreements([gatekeeper({ W1: 4 }), gatekeeper({ W1: 6 }), gatekeeper({ W1: 8 })])).toEqual([]);
  });

  it('shows team scores only once every gatekeeper has scored all ten items', () => {
    const { W6: _missing, ...nine } = all(5);
    expect(teamScoresVisible([gatekeeper(all(5)), gatekeeper(nine), team(all(9))], VBS_ITEM_IDS)).toBe(false);
    expect(teamScoresVisible([gatekeeper(all(5)), gatekeeper(all(6)), team({})], VBS_ITEM_IDS)).toBe(true);
    expect(teamScoresVisible([team(all(9))], VBS_ITEM_IDS)).toBe(false);
  });
});

describe('vbsBand', () => {
  it('reads the total at one decimal, as shown: below 60, 60 to 65, 65 or above', () => {
    expect(vbsBand(59.94)).toBe('below-60');
    expect(vbsBand(59.96)).toBe('60-65');
    expect(vbsBand(62.12)).toBe('60-65');
    expect(vbsBand(64.94)).toBe('60-65');
    expect(vbsBand(64.96)).toBe('65-plus');
    expect(vbsBand(99.97)).toBe('65-plus');
  });
});
