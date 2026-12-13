import { describe, expect, it } from 'vitest';
import {
  SPARK_CRITERIA,
  SPARK_ITEM_IDS,
  sparkDisagreements,
  sparkGatekeeperMeans,
  sparkPositive,
  sparkScoredCount,
  sparkTotal,
} from '../spark';
import { teamScoresVisible } from '../scorecard-raters';

/** docs/specs/strategy.md, S-11; Cooper (2025), IEEE EMR 53(5), Table 1. */
const scores = (values: number[]) => Object.fromEntries(SPARK_ITEM_IDS.map((id, i) => [id, values[i]!]));
const gatekeeper = (values: number[]) => ({ role: 'gatekeeper' as const, scores: scores(values) });

describe('SPARK (S-11)', () => {
  it('weighs the seven criteria 2.0, 2.0, 1.5, 1.5, 1.0, 1.0 and 1.0, summing to 10', () => {
    expect(SPARK_CRITERIA.map((c) => c.weight)).toEqual([2, 2, 1.5, 1.5, 1, 1, 1]);
    expect(SPARK_CRITERIA.reduce((sum, c) => sum + c.weight, 0)).toBe(10);
  });

  it('totals all tens to 100', () => {
    expect(sparkTotal(scores([10, 10, 10, 10, 10, 10, 10]))).toBe(100);
  });

  it('totals scores 8, 7, 6, 5, 9, 6, 7 to 68.5', () => {
    expect(sparkTotal(scores([8, 7, 6, 5, 9, 6, 7]))).toBe(68.5);
  });

  it('gives no total until all seven are scored', () => {
    const six = scores([8, 7, 6, 5, 9, 6, 7]);
    delete six['ethics'];
    expect(sparkTotal(six)).toBeNull();
    expect(sparkScoredCount(six)).toBe(6);
  });

  it('reads the gatekeepers’ mean, flags a spread above an SD of 2, and keeps team scores apart', () => {
    const raters = [gatekeeper([9, 8, 6, 5, 9, 6, 7]), gatekeeper([3, 6, 6, 5, 9, 6, 7]), { role: 'team' as const, scores: scores([0, 0, 0, 0, 0, 0, 0]) }];
    const means = sparkGatekeeperMeans(raters);
    expect(means['alignment']).toBe(6);
    // 2×6 + 2×7 + 1.5×6 + 1.5×5 + 9 + 6 + 7
    expect(sparkTotal(means)).toBe(64.5);
    expect(sparkDisagreements(raters)).toEqual(['alignment']);
    expect(teamScoresVisible(raters, SPARK_ITEM_IDS)).toBe(true);
    expect(teamScoresVisible([{ role: 'gatekeeper', scores: { alignment: 9 } }], SPARK_ITEM_IDS)).toBe(false);
  });

  it('calls 65 or above positive, read at one decimal', () => {
    expect(sparkPositive(65)).toBe(true);
    expect(sparkPositive(64.96)).toBe(true);
    expect(sparkPositive(64.94)).toBe(false);
  });
});
