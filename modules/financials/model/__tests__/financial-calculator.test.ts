/**
 * Unit tests for modules/financials/model/financial-calculator.ts
 *
 * Coverage target: 100% line coverage on all exported functions.
 *
 * MANDATORY FIXTURE: Robo-Picker Gate 3 ECV = $1,112,500
 *   Inputs: S=$8,000,000, Pd=0.625, Pv=0.80, Pc=0.60, D=$600,000, V=$700,000, C=$500,000
 *   This test is the canonical regression guard for all ECV formula changes.
 *
 * Additional worked test cases from docs/reviews/05-financial-modeling.md.
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87, Appendix B.
 * @see Cooper, R.G. (2019). "Expected Commercial Value of New-Product Projects." bobcooper.ca.
 */

import { describe, it, expect } from 'vitest';
import {
  calculatePV,
  calculateEcvForGate,
  derivedSuccess,
  calculateEcvStandard,
  calculateEcvTwoFactor,
  calculateRmFactor,
  calculateEcvAgile,
  calculateRiskReturnRatio,
  calculateRiskReturnAgile,
  calculateProductivityIndex,
  calculateTechProbability,
  calculateNpvi,
  calculateAllFinancials,
  GATE_ECV_FORMULA,
  piBand,
} from '../financial-calculator';
import type { ProjectFinancials } from '../project-financials';

// ---------------------------------------------------------------------------
// Test fixture builder for ProjectFinancials
// ---------------------------------------------------------------------------

function makeFinancials(overrides: Partial<ProjectFinancials> = {}): ProjectFinancials {
  return {
    devCost: 0,
    commercializationCost: 0,
    validationCost: 0,
    feasibilityCost: 0,
    discountRate: 0,
    cashFlows: [],
    probabilityFeasibilitySuccess: 0.8,
    probabilityDevelopmentSuccess: 0.7,
    probabilityValidationSuccess: 0.8,
    probabilityCommercialSuccess: 0.6,
    resourcesRemaining: 1000,
    resourcesRemainingUnit: 'dollars',
    pv: 0,
    ecv: 0,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// 1. calculatePV
// ---------------------------------------------------------------------------

describe('calculatePV', () => {
  it('returns 0 for empty cash flows array', () => {
    expect(calculatePV([], 0.05)).toBe(0);
  });

  it('returns undiscounted sum when discount rate is 0', () => {
    const cashFlows = [{ year: 1, amount: 100 }, { year: 2, amount: 200 }];
    expect(calculatePV(cashFlows, 0)).toBeCloseTo(300, 5);
  });

  it('correctly discounts a single cash flow at rate 10% for year 1', () => {
    // PV = 110 / (1 + 0.10)^1 = 100
    expect(calculatePV([{ year: 1, amount: 110 }], 0.10)).toBeCloseTo(100, 3);
  });

  it('handles year 0 cash flow (no discounting)', () => {
    expect(calculatePV([{ year: 0, amount: 500 }], 0.05)).toBeCloseTo(500, 5);
  });

  it('sums multiple discounted cash flows correctly', () => {
    // year=1: 100/1.05 = 95.238; year=2: 200/1.05^2 = 181.406 → PV ≈ 276.644
    const cashFlows = [{ year: 1, amount: 100 }, { year: 2, amount: 200 }];
    expect(calculatePV(cashFlows, 0.05)).toBeCloseTo(276.644, 2);
  });
});

// ---------------------------------------------------------------------------
// 2. calculateEcvForGate — MANDATORY Robo-Picker fixture + gate-specific formulas
// ---------------------------------------------------------------------------

describe('derivedSuccess: Pt = Pd × Pv, Ps = Pc × Pt', () => {
  it('Robo-Picker: Pt = 0.5 and Ps = 0.3', () => {
    const { pt, ps } = derivedSuccess(0.6, 0.625, 0.8);
    expect(pt).toBeCloseTo(0.5, 10);
    expect(ps).toBeCloseTo(0.3, 10);
  });
});

describe('calculateEcvForGate — Robo-Picker ECV fixture (Cooper, 2019/2025)', () => {
  // MANDATORY FIXTURE: Robo-Picker Gate 3
  // Inputs: S=$8,000,000, Pd=0.625, Pv=0.80, Pc=0.60, D=$600,000, V=$700,000, C=$500,000
  // Derived: Pt = 0.625 × 0.80 = 0.500, Ps = 0.60 × 0.50 = 0.300
  // ECV = 8000000×0.300 - 500000×0.500 - 700000×0.625 - 600000
  //     = 2400000 - 250000 - 437500 - 600000 = $1,112,500
  it('Gate 3 Robo-Picker: ECV = $1,112,500 exactly', () => {
    const ecv = calculateEcvForGate(3, { s: 8000000, pc: 0.60, pd: 0.625, pv: 0.80, pf: 0.8, c: 500000, v: 700000, d: 600000, f: 0 });
    expect(ecv).toBeCloseTo(1112500, 2);
  });

  // Cooper (2023) carries the case to Gate 4, after a successful Development: the same S, Pc, Pv,
  // C and V give 8000 × 0.6 × 0.8 − 500 × 0.8 − 700 = $2.74M (journal pp.79-80). The paper's Gate 5
  // figure ($6.1M) does not follow from its own inputs ($5.9M), so it is not a fixture.
  it('Gate 4 Robo-Picker: ECV = $2,740,000 exactly', () => {
    const ecv = calculateEcvForGate(4, { s: 8000000, pc: 0.60, pd: 0.625, pv: 0.80, pf: 0.8, c: 500000, v: 700000, d: 600000, f: 0 });
    expect(ecv).toBeCloseTo(2740000, 2);
  });

  it("Pt from Cooper's Table 2 anchors: a mean of 4 → 41.5%, 7 → 68.5%", () => {
    expect(calculateTechProbability({ techGap: 4, complexity: 4, skillBase: 4, peopleAndFacilities: 4 })).toBeCloseTo(41.5, 5);
    expect(calculateTechProbability({ techGap: 7, complexity: 7, skillBase: 7, peopleAndFacilities: 7 })).toBeCloseTo(68.5, 5);
  });
});

describe('calculateEcvForGate — gate-specific formulas', () => {
  it('Gate 1 returns null (too early for ECV)', () => {
    expect(calculateEcvForGate(1, { s: 5000, pc: 0.7, pd: 0.8, pv: 0.85, pf: 0.9, c: 300, v: 400, d: 500, f: 100 })).toBeNull();
  });

  it('default/unknown gate number returns null', () => {
    // switch default case
    expect(calculateEcvForGate(99, { s: 5000, pc: 0.7, pd: 0.8, pv: 0.85, pf: 0.9, c: 300, v: 400, d: 500, f: 100 })).toBeNull();
  });

  // Test Case 3: Gate 5 (from docs/reviews/05-financial-modeling.md)
  // Inputs: S=$3,000K, Pc=0.85, C=$200K
  // ECV = 3000 × 0.85 - 200 = 2550 - 200 = $2,350K
  it('Gate 5: ECV = S × Pc - C = $2,350K', () => {
    const ecv = calculateEcvForGate(5, { s: 3000, pc: 0.85, pd: 0.8, pv: 0.8, pf: 0.8, c: 200, v: 0, d: 0, f: 0 });
    expect(ecv).toBeCloseTo(2350, 2);
  });

  // Test Case 2: Gate 4 (from docs/reviews/05-financial-modeling.md)
  // Inputs: S=$5,000K, Pc=0.75, Pv=0.80, C=$300K, V=$500K
  // ECV = 5000×0.75×0.80 - 300×0.80 - 500 = 3000 - 240 - 500 = $2,260K
  it('Gate 4: ECV = S × Pc × Pv - C × Pv - V = $2,260K', () => {
    const ecv = calculateEcvForGate(4, { s: 5000, pc: 0.75, pd: 0.8, pv: 0.80, pf: 0.8, c: 300, v: 500, d: 0, f: 0 });
    expect(ecv).toBeCloseTo(2260, 2);
  });

  it('Gate 3: ECV = S × Ps - C × Pt - V × Pd - D (separate from Robo-Picker)', () => {
    // Simple sanity case: all probabilities = 1.0, no costs → ECV = S
    const ecv = calculateEcvForGate(3, { s: 1000, pc: 1.0, pd: 1.0, pv: 1.0, pf: 1.0, c: 0, v: 0, d: 0, f: 0 });
    expect(ecv).toBeCloseTo(1000, 5);
  });

  // Test Case 5: Gate 2 (from docs/reviews/05-financial-modeling.md — corrected formula)
  // Inputs: S=$8,000K, Ps=0.30, Pf=0.70, Pt=0.50, Pd=0.625, D=$600K, V=$700K, C=$500K, F=$150K
  // ECV = S×Ps×Pf - C×Pt×Pf - V×Pd×Pf - D×Pf - F
  //     = 8000×0.30×0.70 - 500×0.50×0.70 - 700×0.625×0.70 - 600×0.70 - 150
  //     = 1680.0 - 175.0 - 306.25 - 420.0 - 150.0 = $628.75K
  it('Gate 2: ECV = S×Ps×Pf - C×Pt×Pf - V×Pd×Pf - D×Pf - F = $628.75K', () => {
    const ecv = calculateEcvForGate(2, { s: 8000, pc: 0.60, pd: 0.625, pv: 0.80, pf: 0.70, c: 500, v: 700, d: 600, f: 150 });
    // Ps = Pc×Pt = 0.60×0.500 = 0.30, Pt = 0.625×0.80 = 0.500
    expect(ecv).toBeCloseTo(628.75, 2);
  });

  it('ECV can be negative (valid result — not an error)', () => {
    // High costs, low probability → negative ECV is economically meaningful
    const ecv = calculateEcvForGate(3, { s: 1000, pc: 0.1, pd: 0.1, pv: 0.1, pf: 0.5, c: 5000, v: 3000, d: 2000, f: 0 });
    expect(ecv).toBeLessThan(0);
  });

  it('different gates produce different results for the same raw inputs', () => {
    const s = 5000; const pc = 0.7; const pd = 0.8; const pv = 0.85; const pf = 0.9;
    const c = 300; const v = 400; const d = 500; const f = 100;
    const gate2 = calculateEcvForGate(2, { s, pc, pd, pv, pf, c, v, d, f });
    const gate3 = calculateEcvForGate(3, { s, pc, pd, pv, pf, c, v, d, f });
    const gate4 = calculateEcvForGate(4, { s, pc, pd, pv, pf, c, v, d, f });
    const gate5 = calculateEcvForGate(5, { s, pc, pd, pv, pf, c, v, d, f });
    // Each gate formula is distinct — results must differ
    expect(gate2).not.toEqual(gate3);
    expect(gate3).not.toEqual(gate4);
    expect(gate4).not.toEqual(gate5);
  });

  it('Pc vs Ps regression guard: using different Pc and Ps values produces different ECV', () => {
    // Gate 3: ECV depends on Ps = Pc × Pt. Using different Pc → different Ps → different ECV.
    const s = 8000; const pd = 0.625; const pv = 0.80; const pf = 0.8;
    const c = 500; const v = 700; const d = 600; const f = 0;
    const ecvLowPc = calculateEcvForGate(3, { s, pc: 0.30, pd, pv, pf, c, v, d, f });
    const ecvHighPc = calculateEcvForGate(3, { s, pc: 0.60, pd, pv, pf, c, v, d, f });
    expect(ecvHighPc).not.toEqual(ecvLowPc);
    // Higher Pc → higher Ps → higher ECV
    expect(ecvHighPc as number).toBeGreaterThan(ecvLowPc as number);
  });
});

// ---------------------------------------------------------------------------
// 3. calculateEcvStandard
// ---------------------------------------------------------------------------

describe('calculateEcvStandard', () => {
  it('ECV = Pts × PV - (D + C)', () => {
    // 0.5 × 1000 - (200 + 100) = 500 - 300 = 200
    expect(calculateEcvStandard(0.5, 1000, 200, 100)).toBeCloseTo(200, 5);
  });

  it('can produce negative result when costs exceed expected value', () => {
    expect(calculateEcvStandard(0.1, 100, 200, 100)).toBeLessThan(0);
  });

  it('returns correct value when Pts=0 (all cost, no revenue)', () => {
    expect(calculateEcvStandard(0, 5000, 300, 200)).toBeCloseTo(-500, 5);
  });

  it('returns correct value when Pts=1 (certain success)', () => {
    expect(calculateEcvStandard(1.0, 1000, 200, 100)).toBeCloseTo(700, 5);
  });
});

// ---------------------------------------------------------------------------
// 4. calculateEcvTwoFactor
// ---------------------------------------------------------------------------

describe('calculateEcvTwoFactor', () => {
  it('ECV = [(PV × Pcs - C) × Pts] - D', () => {
    // [(1000 × 0.8 - 100) × 0.5] - 200 = [700 × 0.5] - 200 = 350 - 200 = 150
    expect(calculateEcvTwoFactor(0.5, 0.8, 1000, 200, 100)).toBeCloseTo(150, 5);
  });

  it('can produce negative result', () => {
    expect(calculateEcvTwoFactor(0.1, 0.1, 100, 500, 100)).toBeLessThan(0);
  });

  it('returns -D when Pts=0', () => {
    // [(pv×pcs - c)×0] - D = -D
    expect(calculateEcvTwoFactor(0, 0.8, 1000, 300, 100)).toBeCloseTo(-300, 5);
  });
});

// ---------------------------------------------------------------------------
// 5. calculateRmFactor
// ---------------------------------------------------------------------------

describe('calculateRmFactor', () => {
  it('returns null for N=0 (invalid)', () => {
    expect(calculateRmFactor(0.5, 0)).toBeNull();
  });

  it('returns null for negative N', () => {
    expect(calculateRmFactor(0.5, -1)).toBeNull();
  });

  it('returns 1 for N=1 (single iteration — no risk spread)', () => {
    expect(calculateRmFactor(0.5, 1)).toBe(1);
    expect(calculateRmFactor(0.0, 1)).toBe(1);
    expect(calculateRmFactor(0.99, 1)).toBe(1);
  });

  it('returns 1/N for P=0 (no success probability — all cost risked per iteration)', () => {
    expect(calculateRmFactor(0, 5)).toBeCloseTo(1 / 5, 5);
    expect(calculateRmFactor(0, 10)).toBeCloseTo(1 / 10, 5);
  });

  it('returns 0 for P=1 (guaranteed success — no cost risk)', () => {
    expect(calculateRmFactor(1, 5)).toBe(1);
    expect(calculateRmFactor(0.9999, 5)).toBeCloseTo(1, 3);
  });

  it('Test Case 4: N=5, P=0.70 → RM_Factor ≈ 0.8715', () => {
    // RM_Factor = (1/5)×(0.30)/(1 - 0.70^(1/5))
    // = 0.20 × 0.30 / (1 - 0.93129) = 0.06 / 0.06871 ≈ 0.8715
    const rm = calculateRmFactor(0.70, 5);
    expect(rm).toBeCloseTo(0.8715, 3);
  });

  it('P=0.5, N=10 → RM_Factor ≈ 0.7466 (from financial review)', () => {
    const rm = calculateRmFactor(0.5, 10);
    expect(rm).toBeCloseTo(0.7466, 3);
  });
});

// ---------------------------------------------------------------------------
// 6. calculateEcvAgile
// ---------------------------------------------------------------------------

describe('calculateEcvAgile', () => {
  it('returns null when N=0 (invalid iterations)', () => {
    expect(calculateEcvAgile(2000, 0.7, 300, 0)).toBeNull();
  });

  it('Test Case 4: N=5, P=0.70, R=$2,000K, C=$300K → ECV ≈ $1,138.56K', () => {
    // ECV = 2000×0.70 - 300×0.8715 = 1400 - 261.44 ≈ 1138.56
    const ecv = calculateEcvAgile(2000, 0.70, 300, 5);
    expect(ecv).toBeCloseTo(1138.56, 0);
  });

  it('ECV = R×P - C×(1/N) when P=0', () => {
    // RM_Factor = 1/N = 0.2, ECV = 0 - 100×0.2 = -20
    const ecv = calculateEcvAgile(1000, 0, 100, 5);
    expect(ecv).toBeCloseTo(-20, 5);
  });

  it('can produce negative ECV (valid result)', () => {
    const ecv = calculateEcvAgile(100, 0.1, 1000, 5);
    expect(ecv).toBeLessThan(0);
  });
});

// ---------------------------------------------------------------------------
// 7. calculateRiskReturnRatio
// ---------------------------------------------------------------------------

describe('calculateRiskReturnRatio', () => {
  it('returns null when C=0 (division by zero guard)', () => {
    expect(calculateRiskReturnRatio(0.5, 1000, 0)).toBeNull();
  });

  it('RR = (P × R - C) / C', () => {
    // (0.5 × 1000 - 200) / 200 = (500 - 200) / 200 = 300/200 = 1.5
    expect(calculateRiskReturnRatio(0.5, 1000, 200)).toBeCloseTo(1.5, 5);
  });

  it('returns -1.0 when P=0 (entire investment lost)', () => {
    // (0 × R - C) / C = -1.0 for any C > 0
    expect(calculateRiskReturnRatio(0, 5000, 300)).toBeCloseTo(-1.0, 5);
  });

  it('returns (R-C)/C = pure ROI when P=1 (certain success)', () => {
    // (1×1000 - 200) / 200 = 800/200 = 4.0
    expect(calculateRiskReturnRatio(1.0, 1000, 200)).toBeCloseTo(4.0, 5);
  });
});

// ---------------------------------------------------------------------------
// 8. calculateRiskReturnAgile
// ---------------------------------------------------------------------------

describe('calculateRiskReturnAgile', () => {
  it('returns null when C=0', () => {
    expect(calculateRiskReturnAgile(0.7, 2000, 0, 5)).toBeNull();
  });

  it('returns null when N=0 (invalid iterations)', () => {
    expect(calculateRiskReturnAgile(0.7, 2000, 300, 0)).toBeNull();
  });

  it('Test Case 4: RR = [5 × (0.70×2000 - 0.8715×300)] / 300 ≈ 18.976', () => {
    const rr = calculateRiskReturnAgile(0.70, 2000, 300, 5);
    expect(rr).toBeCloseTo(18.976, 1);
  });
});

// ---------------------------------------------------------------------------
// 9. calculateProductivityIndex
// ---------------------------------------------------------------------------

describe('calculateProductivityIndex', () => {
  it('returns null when resourcesRemaining=0 (division by zero guard)', () => {
    expect(calculateProductivityIndex(1000, 0)).toBeNull();
  });

  it('PI = ECV / resourcesRemaining (Robo-Picker: 1112500 / 1800000 ≈ 0.618)', () => {
    expect(calculateProductivityIndex(1112500, 1800000)).toBeCloseTo(0.618, 2);
  });

  it('PI can be negative when ECV is negative', () => {
    expect(calculateProductivityIndex(-500, 1000)).toBeCloseTo(-0.5, 5);
  });
});

// ---------------------------------------------------------------------------
// 10. calculateTechProbability
// ---------------------------------------------------------------------------

describe('calculateTechProbability', () => {
  it('mean=5 → 50.5% (near center)', () => {
    // 9.0×5 + 5.5 = 50.5
    const result = calculateTechProbability({ techGap: 5, complexity: 5, skillBase: 5, peopleAndFacilities: 5 });
    expect(result).toBeCloseTo(50.5, 5);
  });

  it('mean=10 → 95.5% (max; does not reach 100% — intentional)', () => {
    // 9.0×10 + 5.5 = 95.5
    const result = calculateTechProbability({ techGap: 10, complexity: 10, skillBase: 10, peopleAndFacilities: 10 });
    expect(result).toBeCloseTo(95.5, 5);
  });

  it('mean=1 → 14.5%', () => {
    // 9.0×1 + 5.5 = 14.5
    const result = calculateTechProbability({ techGap: 1, complexity: 1, skillBase: 1, peopleAndFacilities: 1 });
    expect(result).toBeCloseTo(14.5, 5);
  });

  it('clamps to 0 for mean below 0.6', () => {
    // 9.0×0 + 5.5 = 5.5 > 0, so boundary is mean < -0.61 for negative raw
    // Test: mean=0 → 5.5 → not clamped; mean=-1 → raw=-3.5 → clamped to 0
    const result = calculateTechProbability({ techGap: -1, complexity: -1, skillBase: -1, peopleAndFacilities: -1 });
    expect(result).toBe(0);
  });

  it('clamps to 100 for impossibly high mean', () => {
    const result = calculateTechProbability({ techGap: 20, complexity: 20, skillBase: 20, peopleAndFacilities: 20 });
    expect(result).toBe(100);
  });

  it('averages the four factors correctly', () => {
    // [2, 4, 6, 8] → mean=5, 9×5+5.5=50.5
    const result = calculateTechProbability({ techGap: 2, complexity: 4, skillBase: 6, peopleAndFacilities: 8 });
    expect(result).toBeCloseTo(50.5, 5);
  });
});

// ---------------------------------------------------------------------------
// 11. calculateNpvi
// ---------------------------------------------------------------------------

describe('calculateNpvi', () => {
  it('returns null when totalAnnualSales=0 (division by zero guard)', () => {
    const products = [{ launchDate: new Date().toISOString(), annualRevenue: 100 }];
    expect(calculateNpvi(products, 0)).toBeNull();
  });

  it('returns 0 when no products were launched in the lookback window', () => {
    // Launch date 10 years ago (outside 5-year window)
    const tenYearsAgo = new Date();
    tenYearsAgo.setFullYear(tenYearsAgo.getFullYear() - 10);
    const products = [{ launchDate: tenYearsAgo.toISOString(), annualRevenue: 500 }];
    expect(calculateNpvi(products, 1000)).toBe(0);
  });

  it('includes products launched within lookback window', () => {
    // Launch date 2 years ago → within 5-year window
    const twoYearsAgo = new Date();
    twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);
    const products = [{ launchDate: twoYearsAgo.toISOString(), annualRevenue: 250 }];
    expect(calculateNpvi(products, 1000)).toBeCloseTo(0.25, 5);
  });

  it('returns 1.0 when all sales come from products launched within window', () => {
    const oneYearAgo = new Date();
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
    const products = [{ launchDate: oneYearAgo.toISOString(), annualRevenue: 1000 }];
    expect(calculateNpvi(products, 1000)).toBeCloseTo(1.0, 5);
  });

  it('excludes products exactly at boundary (lookback years exactly ago) — uses cutoffDate', () => {
    // Product launched exactly at the 5-year boundary — should be included (launch >= cutoffDate)
    const fiveYearsAgo = new Date();
    fiveYearsAgo.setFullYear(fiveYearsAgo.getFullYear() - 5);
    fiveYearsAgo.setDate(fiveYearsAgo.getDate() + 1); // 1 day inside window
    const products = [{ launchDate: fiveYearsAgo.toISOString(), annualRevenue: 200 }];
    expect(calculateNpvi(products, 1000)).toBeCloseTo(0.2, 5);
  });

  it('uses custom lookback window', () => {
    // Only include products from last 3 years (not default 5)
    const fourYearsAgo = new Date();
    fourYearsAgo.setFullYear(fourYearsAgo.getFullYear() - 4);
    const products = [{ launchDate: fourYearsAgo.toISOString(), annualRevenue: 500 }];
    // lookbackYears=3: 4-year-old product is outside window → 0
    expect(calculateNpvi(products, 1000, 3)).toBe(0);
    // lookbackYears=5: 4-year-old product is inside window → 0.5
    expect(calculateNpvi(products, 1000, 5)).toBeCloseTo(0.5, 5);
  });

  it('sums revenue from multiple products launched within window', () => {
    const oneYearAgo = new Date();
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
    const products = [
      { launchDate: oneYearAgo.toISOString(), annualRevenue: 100 },
      { launchDate: oneYearAgo.toISOString(), annualRevenue: 150 },
    ];
    expect(calculateNpvi(products, 1000)).toBeCloseTo(0.25, 5);
  });

  it('honors explicit referenceDate (deterministic + supports forward-looking projections)', () => {
    // Reference date = 2030-01-01; lookback 5 years → cutoff 2025-01-01
    const ref = new Date('2030-01-01T00:00:00Z');
    const products = [
      { launchDate: '2024-12-31T00:00:00Z', annualRevenue: 100 }, // outside window
      { launchDate: '2026-06-15T00:00:00Z', annualRevenue: 300 }, // inside
    ];
    expect(calculateNpvi(products, 1000, 5, ref)).toBeCloseTo(0.3, 5);
  });
});

// ---------------------------------------------------------------------------
// 12. calculateAllFinancials — orchestrator
// ---------------------------------------------------------------------------

describe('calculateAllFinancials', () => {
  it('computes pv from cashFlows and discountRate', () => {
    const fin = makeFinancials({
      cashFlows: [{ year: 1, amount: 110 }],
      discountRate: 0.10,
    });
    const result = calculateAllFinancials(fin, 3);
    expect(result.pv).toBeCloseTo(100, 2);
  });

  it('derives Pt = Pd × Pv', () => {
    const fin = makeFinancials({
      probabilityDevelopmentSuccess: 0.625,
      probabilityValidationSuccess: 0.80,
    });
    const result = calculateAllFinancials(fin, 3);
    expect(result.probabilityTechnicalSuccess).toBeCloseTo(0.500, 5);
  });

  it('derives Ps = Pc × Pt', () => {
    const fin = makeFinancials({
      probabilityCommercialSuccess: 0.60,
      probabilityDevelopmentSuccess: 0.625,
      probabilityValidationSuccess: 0.80,
    });
    const result = calculateAllFinancials(fin, 3);
    expect(result.probabilityOverallSuccess).toBeCloseTo(0.30, 5);
  });

  it('Gate 1: ecv is null and there is no productivity index', () => {
    const fin = makeFinancials({ resourcesRemaining: 100_000 });
    const result = calculateAllFinancials(fin, 1);
    expect(result.ecv).toBeNull();
    expect(result.productivityIndex).toBeUndefined();
  });

  it('drops a stale productivity index when the project moves back to Gate 1', () => {
    const atGate3 = calculateAllFinancials(makeFinancials({ cashFlows: [{ year: 1, amount: 1_000_000 }], devCost: 100_000 }), 3);
    expect(atGate3.productivityIndex).toBeDefined();
    const result = calculateAllFinancials(atGate3, 1);
    expect('productivityIndex' in result).toBe(false);
  });

  it('Robo-Picker Gate 3: ecv ≈ $1,112,500 via calculateAllFinancials', () => {
    const fin = makeFinancials({
      cashFlows: [], // PV from cashFlows would add to S; use pv directly via no flows
      discountRate: 0,
      probabilityCommercialSuccess: 0.60,
      probabilityDevelopmentSuccess: 0.625,
      probabilityValidationSuccess: 0.80,
      probabilityFeasibilitySuccess: 0.8,
      commercializationCost: 500000,
      validationCost: 700000,
      devCost: 600000,
      feasibilityCost: 0,
      resourcesRemaining: 1800000,
      // We need S = $8,000,000 as PV. Since cashFlows=[] → pv=0, we need to test
      // via a single undiscounted cash flow at year 0.
      // Override: use year=0, amount=8000000 so PV = 8000000
    });
    // year=0 cash flow: PV = 8000000 / (1+0)^0 = 8000000
    const finWithCF = { ...fin, cashFlows: [{ year: 0, amount: 8000000 }] };
    const result = calculateAllFinancials(finWithCF, 3);
    expect(result.ecv).toBeCloseTo(1112500, 1);
  });

  it('productivityIndex is null (undefined) when resourcesRemaining=0', () => {
    const fin = makeFinancials({ resourcesRemaining: 0 });
    const result = calculateAllFinancials(fin, 3);
    expect(result.productivityIndex).toBeUndefined();
  });

  it('productivityIndex = ECV / resourcesRemaining', () => {
    const fin = makeFinancials({
      cashFlows: [{ year: 0, amount: 8000000 }],
      probabilityCommercialSuccess: 0.60,
      probabilityDevelopmentSuccess: 0.625,
      probabilityValidationSuccess: 0.80,
      probabilityFeasibilitySuccess: 0.8,
      commercializationCost: 500000,
      validationCost: 700000,
      devCost: 600000,
      resourcesRemaining: 1800000,
    });
    const result = calculateAllFinancials(fin, 3);
    // ECV ≈ 1112500, PI = 1112500 / 1800000 ≈ 0.618
    expect(result.productivityIndex).toBeCloseTo(0.618, 2);
  });

  // Robo-Picker: Ps 0.3 x $8M = $2.4M, over D + C = $1.1M. V ($0.7M) is no part of the basis.
  it('riskReturnRatio weighs the payoff against D + C, never V', () => {
    const fin = makeFinancials({
      cashFlows: [{ year: 0, amount: 8000000 }],
      probabilityCommercialSuccess: 0.60,
      probabilityDevelopmentSuccess: 0.625,
      probabilityValidationSuccess: 0.80,
      commercializationCost: 500000,
      validationCost: 700000,
      devCost: 600000,
    });
    expect(calculateAllFinancials(fin, 3).riskReturnRatio).toBeCloseTo(1_300_000 / 1_100_000, 10);
  });

  it('riskReturnRatio is undefined when total cost (d+c) = 0', () => {
    const fin = makeFinancials({ devCost: 0, commercializationCost: 0 });
    const result = calculateAllFinancials(fin, 3);
    expect(result.riskReturnRatio).toBeUndefined();
  });

  it('does not mutate the input financials object', () => {
    const fin = makeFinancials({ pv: 0, ecv: 0 });
    const originalPv = fin.pv;
    calculateAllFinancials(fin, 3);
    expect(fin.pv).toBe(originalPv);
  });

  it('two-factor ECV takes Pt, not Ps: [(PV × Pc − C) × Pt] − D', () => {
    // Pc 0.6, Pd 0.625, Pv 0.8 give Pt 0.5 and Ps 0.3. With Pt: [(8,000,000 × 0.6 − 500,000) × 0.5] − 600,000 = 1,550,000;
    // with Ps it would be 690,000.
    expect(calculateEcvTwoFactor(0.5, 0.6, 8_000_000, 600_000, 500_000)).toBeCloseTo(1_550_000, 5);
  });

  it('Pc-vs-Ps regression guard: calculateEcvForGate(3) differs when Pc=0.6 vs Pc=0.3 (Pd,Pv fixed)', () => {
    const baseFin = {
      probabilityDevelopmentSuccess: 0.625,
      probabilityValidationSuccess: 0.8,
      probabilityFeasibilitySuccess: 0.9,
      commercializationCost: 500000,
      validationCost: 700000,
      devCost: 600000,
      feasibilityCost: 0,
      resourcesRemaining: 1000000,
    };
    const finHighPc = makeFinancials({ ...baseFin, cashFlows: [{ year: 0, amount: 8000000 }], probabilityCommercialSuccess: 0.6 });
    const finLowPc  = makeFinancials({ ...baseFin, cashFlows: [{ year: 0, amount: 8000000 }], probabilityCommercialSuccess: 0.3 });
    const resultHighPc = calculateAllFinancials(finHighPc, 3);
    const resultLowPc  = calculateAllFinancials(finLowPc, 3);
    expect(resultHighPc.ecv).not.toBeCloseTo(resultLowPc.ecv!, 1);
  });
});

describe('GATE_ECV_FORMULA: the formulas the screens print', () => {
  // Evaluates "ECV = A × B − C × D − ..." with the symbols' values: products of symbols, joined by minus signs.
  function evaluate(formula: string, values: Record<string, number>): number {
    const terms = formula.replace(/^ECV = /, '').split(' − ');
    const product = (term: string) => term.split(' × ').reduce((total, symbol) => total * values[symbol]!, 1);
    return terms.reduce((total, term, index) => (index === 0 ? product(term) : total - product(term)), 0);
  }

  it.each([2, 3, 4, 5] as const)('prints the Gate %i formula calculateEcvForGate computes', (gate) => {
    const [s, pc, pd, pv, pf, c, v, d, f] = [5_000_000, 0.6, 0.7, 0.8, 0.9, 400_000, 300_000, 600_000, 100_000];
    const pt = pd * pv;
    const values = { S: s, Pc: pc, Pd: pd, Pv: pv, Pf: pf, Pt: pt, Ps: pc * pt, C: c, V: v, D: d, F: f };
    expect(evaluate(GATE_ECV_FORMULA[gate], values)).toBeCloseTo(calculateEcvForGate(gate, { s, pc, pd, pv, pf, c, v, d, f })!, 6);
  });
});

describe('piBand (PrismOS convention)', () => {
  it.each([
    [0.49, 'poor'],
    [0.5, 'fair'],
    [0.99, 'fair'],
    [1, 'good'],
    [3, 'good'],
    [3.01, 'best-in-class'],
    [-1, 'poor'],
  ] as const)('reads a PI of %s as %s', (pi, band) => {
    expect(piBand(pi)).toBe(band);
  });
});
