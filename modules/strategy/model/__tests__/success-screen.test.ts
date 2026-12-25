import { describe, expect, it } from 'vitest';
import {
  SUCCESS_SCREEN_1981,
  SUCCESS_SCREEN_1992,
  SUCCESS_SCREEN_DISCLAIMER,
  SUCCESS_SCREEN_LABEL,
  percentileToZ,
  screenProbability,
  screenScore,
} from '../success-screen';

// Report 32, section 2: the printed cases this screen must reproduce.
describe('screenProbability: t = PS / 2.73 on 186 df (Cooper 1981, p.59, fn 9)', () => {
  it("reproduces Cooper's 1985 A.C. motor probabilities within 0.2 points", () => {
    const printed: Array<[number, number]> = [[3.71, 91.3], [4.12, 93.5], [1.55, 71.5], [3.32, 88.8]];
    for (const [score, percent] of printed) expect(Math.abs(screenProbability(score) * 100 - percent)).toBeLessThanOrEqual(0.2);
  });

  it("gives the four Ceram evaluators' printed whole percents (Cooper 1992, Fig. 5), and the mean within a point", () => {
    const evaluators: Array<[number, number]> = [[1.91, 76], [2.8, 85], [4.05, 93], [-0.83, 38]];
    for (const [score, percent] of evaluators) expect(Math.round(screenProbability(score) * 100)).toBe(percent);
    // The mean evaluator (2.53) prints 83%: the 1981 rule gives 82.24%, an inference for the 1992 model.
    expect(Math.abs(screenProbability(2.53) * 100 - 83)).toBeLessThanOrEqual(1);
  });

  it('puts a neutral score above even odds, as the constant does', () => {
    expect(screenProbability(SUCCESS_SCREEN_1992.constant)).toBeCloseTo(0.548, 3);
  });
});

describe('screenScore: the 1981 equation (Cooper 1981, Table III; oriented as Cooper 1985, Table 1)', () => {
  // Cooper (1985), Table 2: factor scores of the three evaluators and the mean weighted evaluator,
  // and Table 4: their printed product scores.
  const cases: Array<[number[], number]> = [
    [[1.17, -0.25, -0.05, -0.2, -0.36, 0.88, -2.05, 1.0], 3.71],
    [[1.11, -0.44, 0.16, 0.04, -0.15, 1.36, -2.11, 1.05], 4.12],
    [[1.33, -0.98, -0.61, -0.55, -0.22, 0.01, -1.03, 0.6], 1.55],
    [[1.19, -0.49, -0.16, -0.19, -0.24, 0.88, -1.82, 0.9], 3.32],
  ];
  // Factor scores print to two decimals and scores to two: a score can be off by Σ|b| × 0.005 + 0.005.
  const bound = SUCCESS_SCREEN_1981.factors.reduce((sum, f) => sum + Math.abs(f.coefficient), 0) * 0.005 + 0.005;

  it('reproduces all four printed A.C. motor scores within rounding, with the economic coefficient 0.772', () => {
    for (const [scores, printed] of cases) {
      const z = new Map(SUCCESS_SCREEN_1981.factors.map((f, i) => [f.key, scores[i]!]));
      expect(Math.abs(screenScore(SUCCESS_SCREEN_1981, (key) => z.get(key)!) - printed)).toBeLessThanOrEqual(bound);
    }
  });
});

describe('screenScore: the 1992 equation from factor percentiles (a PrismOS reading)', () => {
  it("gives Ceram's printed product score from its factor percentiles (Cooper 1992, Fig. 3)", () => {
    const percentiles = [79, 46, 69, 43, 40, 53, 91, 93, 26];
    const z = new Map(SUCCESS_SCREEN_1992.factors.map((f, i) => [f.key, percentileToZ(percentiles[i]!)]));
    const score = screenScore(SUCCESS_SCREEN_1992, (key) => z.get(key)!);
    // Printed 2.53; percentiles rounded to whole numbers allow 2.452 to 2.640.
    expect(score).toBeGreaterThanOrEqual(2.452);
    expect(score).toBeLessThanOrEqual(2.64);
    expect(score).toBeCloseTo(2.545, 2);
  });

  it('reads a percentile as a normal z-score', () => {
    expect(percentileToZ(50)).toBeCloseTo(0, 9);
    expect(percentileToZ(97.5)).toBeCloseTo(1.959964, 5);
    expect(percentileToZ(2.5)).toBeCloseTo(-1.959964, 5);
    expect(percentileToZ(1)).toBeCloseTo(-2.326348, 5);
  });

  it("carries Cooper's 1992 coefficients and constant", () => {
    expect(SUCCESS_SCREEN_1992.factors.map((f) => f.coefficient)).toEqual([1.48, 0.86, 1.19, 0.23, 0.49, 0.7, 0.25, 0.3, 0.23]);
    expect(SUCCESS_SCREEN_1992.constant).toBe(0.33);
  });
});

describe('Success Screen wording', () => {
  it('has one label and one disclaimer, neither using the NewProd name', () => {
    expect(SUCCESS_SCREEN_LABEL).toBe('Success Screen (Cooper 1992)');
    expect(SUCCESS_SCREEN_DISCLAIMER).toBe(
      'Classified 73% of 179 new projects correctly (Cooper, 1992); its probabilities were never checked against outcomes. A screen, not an ECV input.',
    );
    expect(`${SUCCESS_SCREEN_LABEL} ${SUCCESS_SCREEN_DISCLAIMER}`).not.toMatch(/newprod/i);
  });
});
