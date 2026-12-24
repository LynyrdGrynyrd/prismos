import { describe, it, expect } from 'vitest';
import { calculateFuzzyPayoff, isFuzzyRangeOrdered } from '../fuzzy-payoff';

describe('calculateFuzzyPayoff', () => {
  describe('Case 1: all-positive (a - alpha > 0)', () => {
    it('returns fraction=1.0 and case=all-positive', () => {
      const result = calculateFuzzyPayoff({
        npvPessimistic: 1,
        npvMostLikely: 5,
        npvOptimistic: 10,
      });
      expect(result.case).toBe('all-positive');
      expect(result.positiveAreaFraction).toBe(1.0);
      expect(result.rov).toBeGreaterThan(0);
    });

    it('computes correct alpha and beta', () => {
      const result = calculateFuzzyPayoff({
        npvPessimistic: 1,
        npvMostLikely: 5,
        npvOptimistic: 10,
      });
      expect(result.alpha).toBe(4); // 5 - 1
      expect(result.beta).toBe(5);  // 10 - 5
    });

    it('computes possibilisticMean = a + (beta - alpha) / 6', () => {
      const result = calculateFuzzyPayoff({
        npvPessimistic: 1,
        npvMostLikely: 5,
        npvOptimistic: 10,
      });
      // a=5, alpha=4, beta=5 → mean = 5 + (5-4)/6 ≈ 5.1667
      expect(result.possibilisticMean).toBeCloseTo(5 + (5 - 4) / 6);
    });
  });

  describe('Case 2: straddle with a > 0', () => {
    it('returns 0 < fraction < 1 and case=straddle-a-positive', () => {
      const result = calculateFuzzyPayoff({
        npvPessimistic: -2,
        npvMostLikely: 5,
        npvOptimistic: 18,
      });
      expect(result.case).toBe('straddle-a-positive');
      expect(result.positiveAreaFraction).toBeGreaterThan(0);
      expect(result.positiveAreaFraction).toBeLessThan(1);
    });

    it('computes a meaningful ROV', () => {
      const result = calculateFuzzyPayoff({
        npvPessimistic: -2,
        npvMostLikely: 5,
        npvOptimistic: 18,
      });
      expect(result.rov).toBeGreaterThan(0);
    });

    // a = 1, alpha = 3, beta = 3. E(A+) = 1 + 0/6 + (3 - 1)^3 / (6 x 3^2) = 31/27; the area above 0
    // is 1 - (3 - 1)^2 / (3 x 6) = 7/9.
    it('weighs the positive side by hand: mean 31/27, share 7/9', () => {
      const result = calculateFuzzyPayoff({ npvPessimistic: -2, npvMostLikely: 1, npvOptimistic: 4 });
      expect(result.possibilisticMeanPositive).toBeCloseTo(31 / 27, 12);
      expect(result.positiveAreaFraction).toBeCloseTo(7 / 9, 12);
      expect(result.rov).toBeCloseTo((31 / 27) * (7 / 9), 12);
    });

    it('possibilisticMean uses correct formula', () => {
      const result = calculateFuzzyPayoff({
        npvPessimistic: -2,
        npvMostLikely: 5,
        npvOptimistic: 18,
      });
      // a=5, alpha=7, beta=13 → mean = 5 + (13-7)/6 = 6
      expect(result.possibilisticMean).toBeCloseTo(5 + (13 - 7) / 6);
    });
  });

  describe('Case 3: straddle with a ≤ 0', () => {
    it('returns case=straddle-a-negative', () => {
      const result = calculateFuzzyPayoff({
        npvPessimistic: -8,
        npvMostLikely: -2,
        npvOptimistic: 10,
      });
      expect(result.case).toBe('straddle-a-negative');
    });

    it('fraction is between 0 and 1', () => {
      const result = calculateFuzzyPayoff({
        npvPessimistic: -8,
        npvMostLikely: -2,
        npvOptimistic: 10,
      });
      expect(result.positiveAreaFraction).toBeGreaterThan(0);
      expect(result.positiveAreaFraction).toBeLessThan(1);
    });

    it('computes possibilisticMean correctly', () => {
      const result = calculateFuzzyPayoff({
        npvPessimistic: -8,
        npvMostLikely: -2,
        npvOptimistic: 10,
      });
      // a=-2, alpha=6, beta=12 → mean = -2 + (12-6)/6 = -1
      expect(result.possibilisticMean).toBeCloseTo(-2 + (12 - 6) / 6);
    });
  });

  describe('Case 4: all-negative (a + beta ≤ 0)', () => {
    it('returns rov=0, fraction=0, case=all-negative', () => {
      const result = calculateFuzzyPayoff({
        npvPessimistic: -10,
        npvMostLikely: -5,
        npvOptimistic: -1,
      });
      expect(result.case).toBe('all-negative');
      expect(result.rov).toBe(0);
      expect(result.positiveAreaFraction).toBe(0);
    });

    it('possibilisticMean is still computed (negative)', () => {
      const result = calculateFuzzyPayoff({
        npvPessimistic: -10,
        npvMostLikely: -5,
        npvOptimistic: -1,
      });
      // a=-5, alpha=5, beta=4 → mean = -5 + (4-5)/6 ≈ -5.167
      expect(result.possibilisticMean).toBeCloseTo(-5 + (4 - 5) / 6);
    });
  });

  describe('Edge cases', () => {
    it('α=0, β=0 (flat distribution) → no NaN or Infinity', () => {
      const result = calculateFuzzyPayoff({
        npvPessimistic: 5,
        npvMostLikely: 5,
        npvOptimistic: 5,
      });
      expect(isNaN(result.rov)).toBe(false);
      expect(isFinite(result.rov)).toBe(true);
      expect(isNaN(result.possibilisticMean)).toBe(false);
    });

    it('all zeros → no NaN or Infinity', () => {
      const result = calculateFuzzyPayoff({
        npvPessimistic: 0,
        npvMostLikely: 0,
        npvOptimistic: 0,
      });
      expect(isNaN(result.rov)).toBe(false);
      expect(isFinite(result.possibilisticMean)).toBe(true);
    });

    it('possibilisticMean = a + (beta - alpha) / 6 for all cases', () => {
      const cases = [
        { npvPessimistic: 1, npvMostLikely: 5, npvOptimistic: 10 },
        { npvPessimistic: -2, npvMostLikely: 5, npvOptimistic: 18 },
        { npvPessimistic: -8, npvMostLikely: -2, npvOptimistic: 10 },
        { npvPessimistic: -10, npvMostLikely: -5, npvOptimistic: -1 },
      ];
      for (const c of cases) {
        const result = calculateFuzzyPayoff(c);
        const a = c.npvMostLikely;
        const alpha = a - c.npvPessimistic;
        const beta = c.npvOptimistic - a;
        expect(result.possibilisticMean).toBeCloseTo(a + (beta - alpha) / 6);
      }
    });
  });
});

describe('isFuzzyRangeOrdered: pessimistic below optimistic, most likely between them', () => {
  it.each([
    [-2, 5, 15, true],
    [0, 0, 10, true],
    [0, 10, 10, true],
    [10, 10, 10, false],
    [5, 4, 10, false],
    [0, 11, 10, false],
    [10, 5, 0, false],
  ])('reads %s / %s / %s as %s', (npvPessimistic, npvMostLikely, npvOptimistic, ordered) => {
    expect(isFuzzyRangeOrdered({ npvPessimistic, npvMostLikely, npvOptimistic })).toBe(ordered);
  });
});
