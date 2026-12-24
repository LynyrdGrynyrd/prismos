/**
 * Unit tests for modules/prism/model/prism-calculator.ts
 *
 * Coverage target: 100% line coverage on all exported functions.
 *
 * Fixtures derived from Cooper, R.G. (2025). "Predicting New-Product Success."
 * Research-Technology Management, 68(4). — the Robo-Crop case study.
 *
 * @see docs/reviews/05-financial-modeling.md for worked test cases.
 */

import { describe, it, expect } from 'vitest';
import {
  calculateSubFactorAverage,
  calculateCriterionScore,
  calculateTotalPrismScore,
  calculatePs,
  calculateGroupStats,
  calculateImpact,
  rankCriteriaByImpact,
  calculateAllPrism,
  assertWeightIntegrity,
  raterResult,
  scoredCriteria,
  toCriterionScores,
} from '../prism-calculator';
import { PRISM_CRITERIA } from '../prism-criteria';
import type { PrismRater, PrismRaterScores } from '@/modules/projects/model';
import type { PsModelConfig } from '../ps-model';
import { DEFAULT_PS_MODEL } from '../ps-model';

// ---------------------------------------------------------------------------
// Test fixture helpers
// ---------------------------------------------------------------------------

/** Build a minimal rater object. */
function makeRater(id: string, name = id): PrismRater {
  return { id, name, type: 'human' };
}

/**
 * Build a PrismRaterScores object with all sub-factors set to a uniform score.
 * Criteria covered: all 7 (PA, MA, LMS, LTS, CNL, TF, EF).
 */
function makeUniformRaterScores(raterId: string, score: number): PrismRaterScores {
  return {
    raterId,
    criterionScores: PRISM_CRITERIA.map((c) => ({
      criterionId: c.id,
      subFactorScores: c.subFactors.map((sf) => ({ subFactorId: sf.id, score })),
    })),
  };
}

/**
 * Build a rater with specific per-criterion scores (uniform sub-factors per criterion).
 * criterionScores: Record<criterionId, score>
 */
function makeRaterScores(raterId: string, criterionScores: Record<string, number>): PrismRaterScores {
  return {
    raterId,
    criterionScores: PRISM_CRITERIA.filter((c) => c.id in criterionScores).map((c) => ({
      criterionId: c.id,
      subFactorScores: c.subFactors.map((sf) => ({
        subFactorId: sf.id,
        score: criterionScores[c.id]!,
      })),
    })),
  };
}

// ---------------------------------------------------------------------------
// Robo-Crop 4-evaluator fixture (Cooper RTM 2025)
// TAM: PA=9, MA=9, LMS=7, LTS=8, CNL=9, TF=8, EF=10
// ROB: PA=8, MA=9, LMS=4, LTS=4, CNL=9, TF=7, EF=8
// LEC: PA=8, MA=8, LMS=4, LTS=6, CNL=6, TF=7, EF=7
// RW:  PA=7, MA=8, LMS=3, LTS=10, CNL=8, TF=6, EF=9
// Mean criterion scores: PA=8, MA=8.5, LMS=4.5, LTS=7, CNL=8, TF=7, EF=8.5
// Mean total = 8×2.8 + 8.5×1.8 + 4.5×1.4 + 7×1.4 + 8×1.4 + 7×0.8 + 8.5×0.4 = 74.0
// ---------------------------------------------------------------------------

const roboCropRaters: PrismRater[] = [
  makeRater('rater-tam', 'TAM'),
  makeRater('rater-rob', 'ROB'),
  makeRater('rater-lec', 'LEC'),
  makeRater('rater-rw', 'RW'),
];

const roboCropRaterScores: PrismRaterScores[] = [
  makeRaterScores('rater-tam', { PA: 9, MA: 9, LMS: 7, LTS: 8, CNL: 9, TF: 8, EF: 10 }),
  makeRaterScores('rater-rob', { PA: 8, MA: 9, LMS: 4, LTS: 4, CNL: 9, TF: 7, EF: 8 }),
  makeRaterScores('rater-lec', { PA: 8, MA: 8, LMS: 4, LTS: 6, CNL: 6, TF: 7, EF: 7 }),
  makeRaterScores('rater-rw', { PA: 7, MA: 8, LMS: 3, LTS: 10, CNL: 8, TF: 6, EF: 9 }),
];

// ---------------------------------------------------------------------------
// 1. calculateSubFactorAverage
// ---------------------------------------------------------------------------

describe('calculateSubFactorAverage', () => {
  it('returns 0 when raters list is empty', () => {
    const raterScores = [makeUniformRaterScores('r1', 7)];
    expect(calculateSubFactorAverage([], raterScores, 'PA', 'PA1')).toBe(0);
  });

  it('returns 0 when no rater has a score record for the criterion', () => {
    const raters = [makeRater('r1')];
    // raterScores only covers PA but we ask for MA
    const raterScores: PrismRaterScores[] = [{
      raterId: 'r1',
      criterionScores: [{ criterionId: 'PA', subFactorScores: [{ subFactorId: 'PA1', score: 8 }] }],
    }];
    expect(calculateSubFactorAverage(raters, raterScores, 'MA', 'MA1')).toBe(0);
  });

  it('returns 0 when rater has criterion but not the requested sub-factor', () => {
    const raters = [makeRater('r1')];
    const raterScores: PrismRaterScores[] = [{
      raterId: 'r1',
      criterionScores: [{ criterionId: 'PA', subFactorScores: [{ subFactorId: 'PA1', score: 8 }] }],
    }];
    expect(calculateSubFactorAverage(raters, raterScores, 'PA', 'PA2')).toBe(0);
  });

  it('returns the single rater score when there is one rater', () => {
    const raters = [makeRater('r1')];
    const raterScores = [makeUniformRaterScores('r1', 7)];
    expect(calculateSubFactorAverage(raters, raterScores, 'PA', 'PA1')).toBe(7);
  });

  it('returns the average across two raters', () => {
    const raters = [makeRater('r1'), makeRater('r2')];
    const raterScores: PrismRaterScores[] = [
      { raterId: 'r1', criterionScores: [{ criterionId: 'PA', subFactorScores: [{ subFactorId: 'PA1', score: 6 }] }] },
      { raterId: 'r2', criterionScores: [{ criterionId: 'PA', subFactorScores: [{ subFactorId: 'PA1', score: 8 }] }] },
    ];
    expect(calculateSubFactorAverage(raters, raterScores, 'PA', 'PA1')).toBeCloseTo(7, 5);
  });

  it('skips raters with no matching score record (not in raterScores)', () => {
    // r2 is in raters but has no score record → only r1 scores PA1
    const raters = [makeRater('r1'), makeRater('r2')];
    const raterScores: PrismRaterScores[] = [
      { raterId: 'r1', criterionScores: [{ criterionId: 'PA', subFactorScores: [{ subFactorId: 'PA1', score: 10 }] }] },
    ];
    expect(calculateSubFactorAverage(raters, raterScores, 'PA', 'PA1')).toBe(10);
  });

  it('returns correct mean from Robo-Crop PA1 fixture (all 4 raters score 9, 8, 8, 7)', () => {
    // All raters have the same score for all sub-factors within each criterion.
    // PA criterion scores: TAM=9, ROB=8, LEC=8, RW=7 → mean = 8.0
    const avg = calculateSubFactorAverage(roboCropRaters, roboCropRaterScores, 'PA', 'PA1');
    expect(avg).toBeCloseTo(8.0, 5);
  });

  it('handles all-zero scores', () => {
    const raters = [makeRater('r1'), makeRater('r2')];
    const raterScores: PrismRaterScores[] = [
      makeUniformRaterScores('r1', 0),
      makeUniformRaterScores('r2', 0),
    ];
    expect(calculateSubFactorAverage(raters, raterScores, 'PA', 'PA1')).toBe(0);
  });

  it('handles all-ten scores', () => {
    const raters = [makeRater('r1'), makeRater('r2')];
    const raterScores = [makeUniformRaterScores('r1', 10), makeUniformRaterScores('r2', 10)];
    expect(calculateSubFactorAverage(raters, raterScores, 'EF', 'EF1')).toBe(10);
  });
});

// ---------------------------------------------------------------------------
// 2. calculateCriterionScore
// ---------------------------------------------------------------------------

describe('calculateCriterionScore', () => {
  it('returns 0 for unknown criterionId', () => {
    const raters = [makeRater('r1')];
    const raterScores = [makeUniformRaterScores('r1', 5)];
    expect(calculateCriterionScore(raters, raterScores, 'UNKNOWN')).toBe(0);
  });

  it('returns 0 when zero raters', () => {
    expect(calculateCriterionScore([], [], 'PA')).toBe(0);
  });

  it('returns the sub-factor score when all sub-factors have the same score (uniform weights produce score = input)', () => {
    const raters = [makeRater('r1')];
    const raterScores = [makeUniformRaterScores('r1', 7)];
    // With uniform sub-factor scores, criterion score = that score
    expect(calculateCriterionScore(raters, raterScores, 'PA')).toBeCloseTo(7, 5);
  });

  it('computes weighted average for PA with non-uniform sub-factor weights', () => {
    // PA sub-weights: PA1=4.0, PA2=3.0, PA3=3.0
    // Scores: PA1=10, PA2=4, PA3=4 → (10×4 + 4×3 + 4×3) / 10 = (40+12+12)/10 = 6.4
    const raters = [makeRater('r1')];
    const raterScores: PrismRaterScores[] = [{
      raterId: 'r1',
      criterionScores: [{
        criterionId: 'PA',
        subFactorScores: [
          { subFactorId: 'PA1', score: 10 },
          { subFactorId: 'PA2', score: 4 },
          { subFactorId: 'PA3', score: 4 },
        ],
      }],
    }];
    expect(calculateCriterionScore(raters, raterScores, 'PA')).toBeCloseTo(6.4, 5);
  });

  it('matches expected mean criterion score from Robo-Crop LTS (mean 7.0)', () => {
    // LTS: TAM=8, ROB=4, LEC=6, RW=10 → mean = 7.0
    const score = calculateCriterionScore(roboCropRaters, roboCropRaterScores, 'LTS');
    expect(score).toBeCloseTo(7.0, 2);
  });

  it('matches expected mean criterion score from Robo-Crop LMS (mean 4.5)', () => {
    // LMS: TAM=7, ROB=4, LEC=4, RW=3 → mean = 4.5
    const score = calculateCriterionScore(roboCropRaters, roboCropRaterScores, 'LMS');
    expect(score).toBeCloseTo(4.5, 2);
  });
});

// ---------------------------------------------------------------------------
// 3. calculateTotalPrismScore
// ---------------------------------------------------------------------------

describe('calculateTotalPrismScore', () => {
  it('returns 0 with no raters', () => {
    expect(calculateTotalPrismScore([], [])).toBe(0);
  });

  it('returns 50 when all sub-factor scores are 5 (midpoint)', () => {
    const raters = [makeRater('r1')];
    const raterScores = [makeUniformRaterScores('r1', 5)];
    // All criterion scores = 5, total = 5 × 10 (weight sum) = 50
    expect(calculateTotalPrismScore(raters, raterScores)).toBeCloseTo(50, 3);
  });

  it('returns 100 when all sub-factor scores are 10 (max)', () => {
    const raters = [makeRater('r1')];
    const raterScores = [makeUniformRaterScores('r1', 10)];
    expect(calculateTotalPrismScore(raters, raterScores)).toBeCloseTo(100, 3);
  });

  it('returns 0 when all sub-factor scores are 0', () => {
    const raters = [makeRater('r1')];
    const raterScores = [makeUniformRaterScores('r1', 0)];
    expect(calculateTotalPrismScore(raters, raterScores)).toBeCloseTo(0, 3);
  });

  it('matches Robo-Crop group mean total score of 74.0 (Cooper RTM 2025)', () => {
    // Mean criterion scores: PA=8, MA=8.5, LMS=4.5, LTS=7, CNL=8, TF=7, EF=8.5
    // Total = 8×2.8 + 8.5×1.8 + 4.5×1.4 + 7×1.4 + 8×1.4 + 7×0.8 + 8.5×0.4
    //       = 22.4 + 15.3 + 6.3 + 9.8 + 11.2 + 5.6 + 3.4 = 74.0
    const total = calculateTotalPrismScore(roboCropRaters, roboCropRaterScores);
    expect(total).toBeCloseTo(74.0, 1);
  });
});

// ---------------------------------------------------------------------------
// 4. calculatePs — all three model types + edge cases
// ---------------------------------------------------------------------------

describe('calculatePs — lookup model', () => {
  const lookupModel: PsModelConfig = {
    type: 'lookup',
    lookup: [
      { score: 0, ps: 5 },
      { score: 50, ps: 35 },
      { score: 100, ps: 95 },
    ],
  };

  it('returns the min entry ps when score is below the table minimum', () => {
    expect(calculatePs(-10, lookupModel)).toBe(5);
  });

  it('returns the max entry ps when score exceeds the table maximum', () => {
    expect(calculatePs(110, lookupModel)).toBe(95);
  });

  it('returns the exact anchor ps when score matches an anchor exactly (score=50)', () => {
    expect(calculatePs(50, lookupModel)).toBeCloseTo(35, 5);
  });

  it('interpolates correctly between two anchors (score=75 → midpoint between 50 and 100)', () => {
    // t = (75-50)/(100-50) = 0.5 → ps = 35 + 0.5×(95-35) = 35 + 30 = 65
    expect(calculatePs(75, lookupModel)).toBeCloseTo(65, 5);
  });

  it('returns 0 when lookup array is empty (edge case guard)', () => {
    const emptyModel: PsModelConfig = { type: 'lookup', lookup: [] };
    expect(calculatePs(50, emptyModel)).toBe(0);
  });

  it('handles unsorted table by sorting before interpolation', () => {
    const unsortedModel: PsModelConfig = {
      type: 'lookup',
      lookup: [
        { score: 100, ps: 95 },
        { score: 0, ps: 5 },
        { score: 50, ps: 35 },
      ],
    };
    expect(calculatePs(75, unsortedModel)).toBeCloseTo(65, 5);
  });

  it('clamps result to 0 minimum even if table yields negative ps', () => {
    const model: PsModelConfig = {
      type: 'lookup',
      lookup: [{ score: 0, ps: -10 }, { score: 100, ps: 100 }],
    };
    // At score=0 → ps = -10 → clamped to 0
    expect(calculatePs(0, model)).toBe(0);
  });

  it('clamps result to 100 maximum', () => {
    const model: PsModelConfig = {
      type: 'lookup',
      lookup: [{ score: 0, ps: 0 }, { score: 100, ps: 120 }],
    };
    expect(calculatePs(100, model)).toBe(100);
  });

  it('returns Ps ≈ 68% for Robo-Crop total score of 74 using DEFAULT_PS_MODEL', () => {
    // Observed in Cooper RTM 2025: PRISM score 74 → Ps 68%
    const ps = calculatePs(74, DEFAULT_PS_MODEL);
    expect(ps).toBeCloseTo(68, 1);
  });

  it('interpolates between 72→66 and 74→68 for score=73', () => {
    // t = (73-72)/(74-72) = 0.5 → ps = 66 + 0.5×(68-66) = 67
    const ps = calculatePs(73, DEFAULT_PS_MODEL);
    expect(ps).toBeCloseTo(67, 1);
  });
});

describe('calculatePs — linear model', () => {
  const linearModel: PsModelConfig = {
    type: 'linear',
    linear: { slope: 1.2255, intercept: -22.56 },
  };

  it('returns 0 when model.linear is undefined', () => {
    const model: PsModelConfig = { type: 'linear' };
    expect(calculatePs(50, model)).toBe(0);
  });

  it('computes ps = slope × score + intercept', () => {
    // ps = 1.2255 × 76 + (-22.56) = 93.138 - 22.56 = 70.578
    expect(calculatePs(76, linearModel)).toBeCloseTo(70.578, 1);
  });

  it('clamps to 0 for very low scores (score 0 → raw = -22.56 → 0)', () => {
    expect(calculatePs(0, linearModel)).toBe(0);
  });

  it('clamps to 100 for very high scores (score 100 → raw = 99.99 → 99.99; should stay ≤ 100)', () => {
    const ps = calculatePs(100, linearModel);
    expect(ps).toBeLessThanOrEqual(100);
    expect(ps).toBeGreaterThan(90);
  });

  it('matches observed calibration point: score=85 → Ps≈82%', () => {
    // 1.2255×85 - 22.56 = 104.1675 - 22.56 = 81.6075 ≈ 82
    const ps = calculatePs(85, linearModel);
    expect(ps).toBeCloseTo(81.6, 0);
  });
});

describe('calculatePs — logistic model', () => {
  const logisticModel: PsModelConfig = {
    type: 'logistic',
    logistic: { k: 0.1, midpoint: 50 },
  };

  it('returns 0 when model.logistic is undefined', () => {
    const model: PsModelConfig = { type: 'logistic' };
    expect(calculatePs(50, model)).toBe(0);
  });

  it('returns 50 at the midpoint (score = midpoint)', () => {
    // 100 / (1 + e^0) = 100 / 2 = 50
    expect(calculatePs(50, logisticModel)).toBeCloseTo(50, 5);
  });

  it('approaches 100 at high scores (score → ∞ → Ps → 100)', () => {
    expect(calculatePs(1000, logisticModel)).toBeCloseTo(100, 1);
  });

  it('approaches 0 at very low scores (score → -∞ → Ps → 0)', () => {
    expect(calculatePs(-1000, logisticModel)).toBeCloseTo(0, 1);
  });

  it('clamps to [0, 100]', () => {
    const steepModel: PsModelConfig = {
      type: 'logistic',
      logistic: { k: 1, midpoint: 50 },
    };
    // Very high score → raw approaches 100; very low score → raw approaches 0
    expect(calculatePs(200, steepModel)).toBeCloseTo(100, 5);
    expect(calculatePs(-100, steepModel)).toBeCloseTo(0, 5);
  });
});

// ---------------------------------------------------------------------------
// 5. calculateGroupStats
// ---------------------------------------------------------------------------

describe('calculateGroupStats', () => {
  it('returns zeros and empty debateZones for zero raters', () => {
    const result = calculateGroupStats([], []);
    expect(result.debateZones).toEqual([]);
    for (const c of PRISM_CRITERIA) {
      expect(result.means[c.id]).toBe(0);
    }
    expect(result.stdDevs).toEqual({});
  });

  it('gives no spread for a single rater: 0 would read as agreement', () => {
    const raters = [makeRater('r1')];
    const raterScores = [makeUniformRaterScores('r1', 7)];
    const result = calculateGroupStats(raters, raterScores);
    expect(result.debateZones).toEqual([]);
    expect(result.stdDevs).toEqual({});
  });

  it('gives no spread where raters scored different criteria, or only part of the same one', () => {
    const raters = [makeRater('r1'), makeRater('r2')];
    const partMa = { raterId: 'r2', criterionScores: [{ criterionId: 'MA', subFactorScores: [{ subFactorId: 'MA1', score: 1 }] }] };
    const apart = calculateGroupStats(raters, [makeRaterScores('r1', { PA: 8 }), makeRaterScores('r2', { MA: 5 })]);
    expect(apart).toMatchObject({ stdDevs: {}, debateZones: [] });
    const partly = calculateGroupStats(raters, [makeRaterScores('r1', { MA: 9 }), partMa]);
    expect(partly).toMatchObject({ stdDevs: {}, debateZones: [] });
  });

  it('is not a debate zone at a spread of exactly 1.5', () => {
    // 2 and 5 with two at 3.5: squares 2.25 + 2.25 + 0 = 4.5, over n - 1 = 2, is 2.25, whose root is 1.5.
    const raters = ['r1', 'r2', 'r3'].map((id) => makeRater(id));
    const at = (id: string, PA: number) => makeRaterScores(id, { PA });
    const exact = calculateGroupStats(raters, [at('r1', 2), at('r2', 3.5), at('r3', 5)]);
    expect(exact.stdDevs['PA']).toBe(1.5);
    expect(exact.debateZones).toEqual([]);
  });

  it('returns correct mean scores for two raters with known scores', () => {
    const raters = [makeRater('r1'), makeRater('r2')];
    // r1: all criteria = 4, r2: all criteria = 8 → means = 6
    const raterScores = [makeUniformRaterScores('r1', 4), makeUniformRaterScores('r2', 8)];
    const result = calculateGroupStats(raters, raterScores);
    for (const c of PRISM_CRITERIA) {
      expect(result.means[c.id]).toBeCloseTo(6, 5);
    }
  });

  it('returns non-zero stdDev for two raters with different scores', () => {
    const raters = [makeRater('r1'), makeRater('r2')];
    const raterScores = [makeUniformRaterScores('r1', 4), makeUniformRaterScores('r2', 8)];
    const result = calculateGroupStats(raters, raterScores);
    // Sample std dev of [4, 8]: mean=6, variance=(4-6)²+(8-6)²)/1 = 8, σ=2√2≈2.828
    for (const c of PRISM_CRITERIA) {
      expect(result.stdDevs[c.id]).toBeCloseTo(2 * Math.sqrt(2), 3);
    }
  });

  it('does NOT flag a debate zone at σ = 1.4 (below threshold 1.5)', () => {
    // Construct two raters where σ is just under 1.5
    // For sample std dev = 1.4: [mean-x, mean+x] where 2x² = (1.4)²×1 → x = 1.4/√2 ≈ 0.99
    // Let mean=5, scores=[5-0.99, 5+0.99] = [4.01, 5.99] → σ ≈ 1.4
    const raters = [makeRater('r1'), makeRater('r2')];
    const score1 = 5 - 1.4 / Math.sqrt(2); // ≈ 4.01
    const score2 = 5 + 1.4 / Math.sqrt(2); // ≈ 5.99
    // Use EF (only 2 sub-factors, clean weights), set PA–TF to same score
    const rs1: PrismRaterScores = {
      raterId: 'r1',
      criterionScores: PRISM_CRITERIA.map((c) => ({
        criterionId: c.id,
        subFactorScores: c.subFactors.map((sf) => ({ subFactorId: sf.id, score: c.id === 'PA' ? score1 : 5 })),
      })),
    };
    const rs2: PrismRaterScores = {
      raterId: 'r2',
      criterionScores: PRISM_CRITERIA.map((c) => ({
        criterionId: c.id,
        subFactorScores: c.subFactors.map((sf) => ({ subFactorId: sf.id, score: c.id === 'PA' ? score2 : 5 })),
      })),
    };
    const result = calculateGroupStats(raters, [rs1, rs2]);
    // σ for PA ≈ 1.4 → NOT in debate zone
    expect(result.debateZones).not.toContain('PA');
  });

  it('flags debate zone at σ = 1.6 (above threshold 1.5)', () => {
    // For sample std dev ≈ 1.6: scores=[5-1.6/√2, 5+1.6/√2]
    const raters = [makeRater('r1'), makeRater('r2')];
    const offset = 1.6 / Math.sqrt(2);
    const rs1: PrismRaterScores = {
      raterId: 'r1',
      criterionScores: PRISM_CRITERIA.map((c) => ({
        criterionId: c.id,
        subFactorScores: c.subFactors.map((sf) => ({
          subFactorId: sf.id,
          score: c.id === 'PA' ? 5 - offset : 5,
        })),
      })),
    };
    const rs2: PrismRaterScores = {
      raterId: 'r2',
      criterionScores: PRISM_CRITERIA.map((c) => ({
        criterionId: c.id,
        subFactorScores: c.subFactors.map((sf) => ({
          subFactorId: sf.id,
          score: c.id === 'PA' ? 5 + offset : 5,
        })),
      })),
    };
    const result = calculateGroupStats(raters, [rs1, rs2]);
    expect(result.debateZones).toContain('PA');
  });

  it('LTS is in debate zone for Robo-Crop fixture (σ=2.24 per RTM paper)', () => {
    const result = calculateGroupStats(roboCropRaters, roboCropRaterScores);
    expect(result.debateZones).toContain('LTS');
  });

  it('Robo-Crop PA mean ≈ 8.0', () => {
    const result = calculateGroupStats(roboCropRaters, roboCropRaterScores);
    expect(result.means['PA']).toBeCloseTo(8.0, 1);
  });

  it('handles rater with no score record for a criterion (exclude from that criterion stats)', () => {
    // r2 has no PA scores
    const raters = [makeRater('r1'), makeRater('r2')];
    const rs1 = makeRaterScores('r1', { PA: 8, MA: 5, LMS: 5, LTS: 5, CNL: 5, TF: 5, EF: 5 });
    const rs2: PrismRaterScores = {
      raterId: 'r2',
      criterionScores: [{
        criterionId: 'MA',
        subFactorScores: [{ subFactorId: 'MA1', score: 5 }, { subFactorId: 'MA2', score: 5 }, { subFactorId: 'MA3', score: 5 }],
      }],
    };
    const result = calculateGroupStats(raters, [rs1, rs2]);
    // Only r1 has PA: a mean, and no spread.
    expect(result.means['PA']).toBeCloseTo(8, 5);
    expect(result.stdDevs).not.toHaveProperty('PA');
  });
});

// ---------------------------------------------------------------------------
// 6. calculateImpact
// ---------------------------------------------------------------------------

describe('calculateImpact', () => {
  it('returns 0 when criterion score is exactly 5 (neutral midpoint)', () => {
    expect(calculateImpact(5, 2.8)).toBe(0);
  });

  it('returns positive impact when score > 5', () => {
    // (8 - 5) × 2.8 = 3 × 2.8 = 8.4
    expect(calculateImpact(8, 2.8)).toBeCloseTo(8.4, 5);
  });

  it('returns negative impact when score < 5', () => {
    // (3 - 5) × 1.4 = -2 × 1.4 = -2.8
    expect(calculateImpact(3, 1.4)).toBeCloseTo(-2.8, 5);
  });

  it('returns zero impact for any criterion when score = 5', () => {
    for (const c of PRISM_CRITERIA) {
      expect(calculateImpact(5, c.weight)).toBe(0);
    }
  });

  it('returns maximum positive impact at score 10 with highest weight criterion (PA weight=2.8)', () => {
    // (10 - 5) × 2.8 = 14.0
    expect(calculateImpact(10, 2.8)).toBeCloseTo(14.0, 5);
  });
});

describe('rankCriteriaByImpact', () => {
  const neutral = Object.fromEntries(PRISM_CRITERIA.map((c) => [c.id, 5]));
  const names = (rows: { id: string }[]) => rows.map((r) => r.id);

  it('sorts by impact and names the biggest strength and weakness', () => {
    // PA (8 - 5) × 2.8 = 8.4; MA (3 - 5) × 1.8 = -3.6
    const { rows, strengths, weaknesses } = rankCriteriaByImpact({ ...neutral, PA: 8, MA: 3 });
    expect(rows).toHaveLength(PRISM_CRITERIA.length);
    expect(rows[0]).toMatchObject({ id: 'PA', impact: 8.4 });
    expect(rows.at(-1)).toMatchObject({ id: 'MA', impact: -3.6 });
    expect(names(strengths)).toEqual(['PA']);
    expect(names(weaknesses)).toEqual(['MA']);
  });

  it('names every criterion tied at the top', () => {
    // LMS and LTS share weight 1.4: (7 - 5) × 1.4 = 2.8 each
    expect(names(rankCriteriaByImpact({ ...neutral, LMS: 7, LTS: 7 }).strengths)).toEqual(['LMS', 'LTS']);
  });

  it('has no strengths or weaknesses when every criterion sits at 5', () => {
    const { strengths, weaknesses } = rankCriteriaByImpact(neutral);
    expect(strengths).toEqual([]);
    expect(weaknesses).toEqual([]);
  });

  it('counts an unscored criterion as 0', () => {
    // All 0: impact = -5 × weight, lowest for PA (-14)
    const { strengths, weaknesses } = rankCriteriaByImpact({});
    expect(strengths).toEqual([]);
    expect(names(weaknesses)).toEqual(['PA']);
  });
});

// ---------------------------------------------------------------------------
// 7. calculateAllPrism
// ---------------------------------------------------------------------------

describe('calculateAllPrism', () => {
  it('returns groupStats=undefined for single-rater evaluation', () => {
    const evaluation = {
      id: 'eval-2',
      projectId: 'proj-1',
      name: 'Solo',
      mode: 'individual' as const,
      raters: [makeRater('r1')],
      raterScores: [makeUniformRaterScores('r1', 5)],
      calculations: { mainScores: {}, totalScore: 0, ps: 0, psModel: 'lookup' as const },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const result = calculateAllPrism(evaluation, DEFAULT_PS_MODEL);
    expect(result.groupStats).toBeUndefined();
  });

  it('returns groupStats for multi-rater evaluation', () => {
    const evaluation = {
      id: 'eval-3',
      projectId: 'proj-1',
      name: 'Group',
      mode: 'group' as const,
      raters: [makeRater('r1'), makeRater('r2')],
      raterScores: [makeUniformRaterScores('r1', 6), makeUniformRaterScores('r2', 8)],
      calculations: { mainScores: {}, totalScore: 0, ps: 0, psModel: 'lookup' as const },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const result = calculateAllPrism(evaluation, DEFAULT_PS_MODEL);
    expect(result.groupStats).toBeDefined();
    expect(result.groupStats?.debateZones).toBeDefined();
  });

  it('totalScore ≈ 74.0 for Robo-Crop group evaluation', () => {
    const evaluation = {
      id: 'eval-rc',
      projectId: 'proj-rc',
      name: 'Robo-Crop Gate 3',
      mode: 'group' as const,
      raters: roboCropRaters,
      raterScores: roboCropRaterScores,
      calculations: { mainScores: {}, totalScore: 0, ps: 0, psModel: 'lookup' as const },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const result = calculateAllPrism(evaluation, DEFAULT_PS_MODEL);
    expect(result.totalScore).toBeCloseTo(74.0, 1);
    expect(result.ps).toBeCloseTo(68, 1);
    expect(result.psModel).toBe('lookup');
  });

  it('mainScores keys match PRISM_CRITERIA ids', () => {
    const evaluation = {
      id: 'eval-4',
      projectId: 'proj-1',
      name: 'Test',
      mode: 'individual' as const,
      raters: [makeRater('r1')],
      raterScores: [makeUniformRaterScores('r1', 5)],
      calculations: { mainScores: {}, totalScore: 0, ps: 0, psModel: 'lookup' as const },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const result = calculateAllPrism(evaluation, DEFAULT_PS_MODEL);
    for (const c of PRISM_CRITERIA) {
      expect(result.mainScores[c.id]).toBeDefined();
    }
  });
});

describe('calculateAllPrism: no total or Ps until 7 of 7 criteria are scored', () => {
  const PA = PRISM_CRITERIA.find((c) => c.id === 'PA')!;
  const aiRater: PrismRater = { id: 'ai', name: 'AI', type: 'ai-generated' };

  it('one sub-factor (PA1 = 9) scores no criterion, so there is no total or Ps', () => {
    const result = calculateAllPrism(
      {
        raters: [makeRater('r1')],
        raterScores: [
          { raterId: 'r1', criterionScores: [{ criterionId: 'PA', subFactorScores: [{ subFactorId: PA.subFactors[0]!.id, score: 9 }] }] },
        ],
      },
      DEFAULT_PS_MODEL,
    );
    expect(result).toMatchObject({ scoredCriteria: 0, totalScore: null, ps: null, mainScores: {} });
  });

  it('an empty evaluation has no total or Ps', () => {
    const result = calculateAllPrism({ raters: [], raterScores: [] }, DEFAULT_PS_MODEL);
    expect(result).toMatchObject({ scoredCriteria: 0, totalScore: null, ps: null, mainScores: {} });
  });

  it('keeps the score of each fully scored criterion and leaves out the rest', () => {
    const result = calculateAllPrism(
      { raters: [makeRater('r1')], raterScores: [makeRaterScores('r1', { PA: 9, MA: 7, LMS: 4, LTS: 6 })] },
      DEFAULT_PS_MODEL,
    );
    expect(result.scoredCriteria).toBe(4);
    expect(result.mainScores).toEqual({ PA: 9, MA: 7, LMS: 4, LTS: 6 });
    expect(result.totalScore).toBeNull();
    expect(result.ps).toBeNull();
  });

  it('AI scores never complete a criterion', () => {
    const result = calculateAllPrism(
      {
        raters: [makeRater('r1'), aiRater],
        raterScores: [
          makeRaterScores('r1', { PA: 8, MA: 8, LMS: 8, LTS: 8, CNL: 8, TF: 8 }),
          makeUniformRaterScores('ai', 4),
        ],
      },
      DEFAULT_PS_MODEL,
    );
    expect(result.scoredCriteria).toBe(6);
    expect(result.mainScores['EF']).toBeUndefined();
    expect(result.totalScore).toBeNull();
  });

  it('7 of 7 gives the total and Ps', () => {
    const result = calculateAllPrism({ raters: roboCropRaters, raterScores: roboCropRaterScores }, DEFAULT_PS_MODEL);
    expect(result.scoredCriteria).toBe(7);
    expect(result.totalScore).toBeCloseTo(74.0, 1);
    expect(result.ps).toBeCloseTo(68, 1);
  });

  it('an AI rater never moves the total, Ps or criterion scores (P-03)', () => {
    const result = calculateAllPrism(
      { raters: [makeRater('r1'), aiRater], raterScores: [makeUniformRaterScores('r1', 8), makeUniformRaterScores('ai', 4)] },
      DEFAULT_PS_MODEL,
    );
    expect(result.totalScore).toBeCloseTo(80.0, 1);
    expect(result.ps).toBeCloseTo(75.1, 1);
    expect(result.mainScores['PA']).toBe(8);
  });

  it('group stats leave AI raters out (P-03)', () => {
    const result = calculateAllPrism(
      {
        raters: [makeRater('r1'), makeRater('r2'), aiRater],
        raterScores: [makeUniformRaterScores('r1', 8), makeUniformRaterScores('r2', 8), makeUniformRaterScores('ai', 1)],
      },
      DEFAULT_PS_MODEL,
    );
    expect(Object.values(result.groupStats?.standardDeviations ?? {})).toEqual(PRISM_CRITERIA.map(() => 0));
    expect(result.groupStats?.debateZones).toEqual([]);
  });

  it('group stats need two human raters and cover scored criteria only', () => {
    const humanAndAi = calculateAllPrism(
      { raters: [makeRater('r1'), aiRater], raterScores: [makeUniformRaterScores('r1', 8), makeUniformRaterScores('ai', 2)] },
      DEFAULT_PS_MODEL,
    );
    expect(humanAndAi.groupStats).toBeUndefined();

    const twoHumans = calculateAllPrism(
      {
        raters: [makeRater('r1'), makeRater('r2')],
        raterScores: [makeRaterScores('r1', { PA: 2, MA: 8 }), makeRaterScores('r2', { PA: 9, MA: 8 })],
      },
      DEFAULT_PS_MODEL,
    );
    expect(Object.keys(twoHumans.groupStats?.standardDeviations ?? {})).toEqual(['PA', 'MA']);
    expect(twoHumans.groupStats?.debateZones).toEqual(['PA']);
  });

  it('has no group stats while no criterion has two raters', () => {
    const result = calculateAllPrism(
      { raters: [makeRater('r1'), makeRater('r2')], raterScores: [makeRaterScores('r1', { PA: 2 }), makeRaterScores('r2', { MA: 8 })] },
      DEFAULT_PS_MODEL,
    );
    expect(result.groupStats).toBeUndefined();
  });

  it("the team's score is the mean of the complete cards: one still being filled in moves nothing", () => {
    const raters = [makeRater('ana'), makeRater('ben'), makeRater('cal')];
    const team = (...raterScores: PrismRaterScores[]) => calculateAllPrism({ raters, raterScores }, DEFAULT_PS_MODEL);

    const oneAndAHalf = team(makeUniformRaterScores('ana', 8), makeRaterScores('ben', { PA: 2, MA: 2 }));
    expect(oneAndAHalf.totalScore).toBeCloseTo(80, 10);
    expect(oneAndAHalf.mainScores['PA']).toBeCloseTo(8, 10);
    // The spread is there for the two criteria both have scored.
    expect(Object.keys(oneAndAHalf.groupStats?.standardDeviations ?? {})).toEqual(['PA', 'MA']);

    const two = team(makeUniformRaterScores('ana', 8), makeUniformRaterScores('ben', 5), makeRaterScores('cal', { PA: 1 }));
    expect(two.totalScore).toBeCloseTo(65, 10);
    expect(two.mainScores['PA']).toBeCloseTo(6.5, 10);
  });
});

// ---------------------------------------------------------------------------
// 8. assertWeightIntegrity
// ---------------------------------------------------------------------------

describe('raterResult and scoredCriteria: one rater, 7 of 7 (P-02)', () => {
  const rater = makeRater('r1');
  const full = makeUniformRaterScores('r1', 6);

  it("gives a rater's own total and Ps once every sub-factor has a score", () => {
    const others = makeUniformRaterScores('r2', 2);
    const result = raterResult(rater, [others, full], DEFAULT_PS_MODEL);
    expect(result.scored).toHaveLength(PRISM_CRITERIA.length);
    expect(result.total).toBe(calculateTotalPrismScore([rater], [full]));
    expect(result.ps).toBe(calculatePs(calculateTotalPrismScore([rater], [full]), DEFAULT_PS_MODEL));
  });

  it('gives no total or Ps while one sub-factor is missing, and counts only complete criteria', () => {
    const [first, ...rest] = full.criterionScores;
    const partial = { raterId: 'r1', criterionScores: [{ ...first!, subFactorScores: first!.subFactorScores.slice(1) }, ...rest] };
    expect(raterResult(rater, [partial], DEFAULT_PS_MODEL)).toEqual({ scored: PRISM_CRITERIA.slice(1), total: null, ps: null });
    expect(scoredCriteria([])).toEqual([]);
  });
});

describe('assertWeightIntegrity', () => {
  it('does not throw for valid PRISM_CRITERIA weights', () => {
    expect(() => assertWeightIntegrity()).not.toThrow();
  });

  it('confirms criterion weights sum to 10.0', () => {
    const sum = PRISM_CRITERIA.reduce((acc, c) => acc + c.weight, 0);
    expect(sum).toBeCloseTo(10.0, 3);
  });

  it('confirms every criterion sub-factor weights sum to 10.0', () => {
    for (const c of PRISM_CRITERIA) {
      const sum = c.subFactors.reduce((acc, sf) => acc + sf.weight, 0);
      expect(sum).toBeCloseTo(10.0, 3);
    }
  });
});

describe('toCriterionScores', () => {
  it('groups a flat map by criterion and leaves out what is absent', () => {
    expect(toCriterionScores({ PA2: 7, PA1: 8, EF2: 3 })).toEqual([
      { criterionId: 'PA', subFactorScores: [{ subFactorId: 'PA1', score: 8 }, { subFactorId: 'PA2', score: 7 }] },
      { criterionId: 'EF', subFactorScores: [{ subFactorId: 'EF2', score: 3 }] },
    ]);
    expect(toCriterionScores({})).toEqual([]);
  });
});
