import { describe, it, expect } from 'vitest';
import { standardDeviation, calculateAllForScenario, isInDebateZone } from '../prism-calculations';
import { PRISM_CRITERIA, SUB_WEIGHTS } from '@/types/prism';
import type { Scenario } from '@/types/prism';

// Build a scenario with uniform scores across all sub-factors
function makeScenario(scoreValue: number, overrides: Partial<Scenario['financials']> = {}): Scenario {
  const scores: Record<string, number> = {};
  PRISM_CRITERIA.forEach((criterion) => {
    criterion.subFactors.forEach((sf) => {
      scores[sf.id] = scoreValue;
    });
  });

  return {
    scenarioId: 'test-1',
    name: 'Test Scenario',
    evaluationMode: 'individual',
    raters: [{ id: 'r1', name: 'Rater 1', type: 'human', scores }],
    financials: {
      developmentCost: 0,
      commercializationCost: 0,
      discountRate: 0,
      cashFlows: [],
      ...overrides,
    },
    calculations: {
      mainScores: {},
      totalScore: 0,
      ps: 0,
      pv: 0,
      ecv: 0,
    },
  };
}

describe('standardDeviation', () => {
  it('returns 0 for single value array', () => {
    expect(standardDeviation([5])).toBe(0);
  });

  it('returns 0 for empty array', () => {
    expect(standardDeviation([])).toBe(0);
  });

  it('computes correct std dev for known values', () => {
    // [2, 4, 4, 4, 5, 5, 7, 9] → mean=5, variance=4, std=2
    const result = standardDeviation([2, 4, 4, 4, 5, 5, 7, 9]);
    expect(result).toBeCloseTo(2.138, 2);
  });

  it('returns 0 for identical values', () => {
    expect(standardDeviation([5, 5, 5, 5])).toBe(0);
  });
});

describe('calculateAllForScenario', () => {
  it('returns original calculations when no raters', () => {
    const scenario = makeScenario(5);
    scenario.raters = [];
    const result = calculateAllForScenario(scenario);
    expect(result).toBe(scenario.calculations);
  });

  it('computes totalScore = 50 when all sub-factor scores are 5', () => {
    const scenario = makeScenario(5);
    const result = calculateAllForScenario(scenario);
    expect(result.totalScore).toBeCloseTo(50, 3);
  });

  it('computes mainScores for all criteria with uniform scores', () => {
    const scenario = makeScenario(5);
    const result = calculateAllForScenario(scenario);
    PRISM_CRITERIA.forEach((criterion) => {
      expect(result.mainScores[criterion.id]).toBeCloseTo(5, 3);
    });
  });

  it('computes ps via the lookup-table model (matches modern PRISM surfaces)', () => {
    // Score=50 → Ps≈35 per the DEFAULT_PS_MODEL extrapolated midpoint anchor.
    // Migrated 2026-04-25 from the deprecated 1.29x − 27.61 regression
    // (which CLAUDE.md forbids) to the lookup table used by lib/prism-calculator.ts.
    const scenario = makeScenario(5);
    const result = calculateAllForScenario(scenario);
    expect(result.ps).toBeGreaterThan(30);
    expect(result.ps).toBeLessThan(45);
  });

  it('returns the lookup-table floor (5) at score=0 (no extrapolation below floor)', () => {
    const scenario = makeScenario(0);
    const result = calculateAllForScenario(scenario);
    expect(result.ps).toBe(5);
  });

  it('returns the lookup-table ceiling (95) at score=10 — no Cooper observation above 95', () => {
    const scenario = makeScenario(10);
    const result = calculateAllForScenario(scenario);
    expect(result.ps).toBe(95);
  });

  it('computes pv as sum of undiscounted cash flows when rate=0', () => {
    const scenario = makeScenario(5, {
      discountRate: 0,
      cashFlows: [
        { id: 'cf1', year: 1, value: 100_000 },
        { id: 'cf2', year: 2, value: 200_000 },
      ],
    });
    const result = calculateAllForScenario(scenario);
    expect(result.pv).toBeCloseTo(300_000, 0);
  });

  it('applies discount rate to cash flows', () => {
    const scenario = makeScenario(5, {
      discountRate: 10,
      cashFlows: [{ id: 'cf1', year: 1, value: 110_000 }],
    });
    const result = calculateAllForScenario(scenario);
    // 110000 / (1 + 0.10)^1 = 100000
    expect(result.pv).toBeCloseTo(100_000, 0);
  });

  it('computes ecv subtracting development and commercialization costs', () => {
    const scenario = makeScenario(5, {
      discountRate: 0,
      cashFlows: [{ id: 'cf1', year: 1, value: 1_000_000 }],
      developmentCost: 100_000,
      commercializationCost: 50_000,
    });
    const result = calculateAllForScenario(scenario);
    // ecv = (ps/100) * pv - (devCost + commCost)
    const expectedEcv = (result.ps / 100) * 1_000_000 - 150_000;
    expect(result.ecv).toBeCloseTo(expectedEcv, 0);
  });

  it('handles zero cash flows', () => {
    const scenario = makeScenario(5, { cashFlows: [] });
    const result = calculateAllForScenario(scenario);
    expect(result.pv).toBe(0);
  });

  it('averages scores across multiple raters', () => {
    const makeScores = (val: number) => {
      const scores: Record<string, number> = {};
      PRISM_CRITERIA.forEach((c) => c.subFactors.forEach((sf) => { scores[sf.id] = val; }));
      return scores;
    };
    const scenario = makeScenario(5);
    scenario.raters = [
      { id: 'r1', name: 'Rater 1', type: 'human', scores: makeScores(4) },
      { id: 'r2', name: 'Rater 2', type: 'human', scores: makeScores(6) },
    ];
    const result = calculateAllForScenario(scenario);
    // Average of 4 and 6 = 5, so totalScore should still be 50
    expect(result.totalScore).toBeCloseTo(50, 3);
  });
});

describe('isInDebateZone', () => {
  it('returns true when scores are within threshold', () => {
    expect(isInDebateZone(5, 6)).toBe(true);
  });

  it('returns true when scores are equal', () => {
    expect(isInDebateZone(5, 5)).toBe(true);
  });

  it('returns true when difference equals threshold exactly', () => {
    expect(isInDebateZone(5, 6.5)).toBe(true);
  });

  it('returns false when difference exceeds threshold', () => {
    expect(isInDebateZone(3, 7)).toBe(false);
  });

  it('handles differences symmetrically (order does not matter)', () => {
    // diff = 1 ≤ 1.5 threshold → true
    expect(isInDebateZone(6, 5)).toBe(true);
    expect(isInDebateZone(5, 6)).toBe(true);
    // diff = 4 > 1.5 threshold → false
    expect(isInDebateZone(7, 3)).toBe(false);
    expect(isInDebateZone(3, 7)).toBe(false);
  });
});
