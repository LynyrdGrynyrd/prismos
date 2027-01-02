import { describe, expect, it } from 'vitest';
import {
  calculateDiscountedPayback,
  calculateIrr,
  deriveCfoMetrics,
  totalProjectInvestment,
} from '../cfo-metrics';

describe('cfo-metrics', () => {
  it('computes exact analytical IRR and returns null when invalid', () => {
    expect(calculateIrr(100, [{ year: 1, amount: 110 }])).toBeCloseTo(0.1, 6);
    expect(calculateIrr(100, [{ year: 1, amount: 60 }, { year: 2, amount: 60 }])).toBeCloseTo(0.130662, 5);
    expect(calculateIrr(100, [{ year: 1, amount: 80 }])).toBeCloseTo(-0.2, 6);
    expect(calculateIrr(100, [{ year: 1, amount: -50 }])).toBeNull();
    expect(calculateIrr(0, [{ year: 1, amount: 100 }])).toBeNull();
    expect(calculateIrr(100, [])).toBeNull();
  });

  it('computes exact and interpolated discounted payback period', () => {
    expect(calculateDiscountedPayback(100, [{ year: 1, amount: 100 }], 0)).toBeCloseTo(1, 6);
    expect(calculateDiscountedPayback(100, [{ year: 1, amount: 50 }, { year: 2, amount: 100 }], 0)).toBeCloseTo(1.5, 6);
    // At 10%: Y1 PV = 110/1.1 = 100 -> payback at year 1.
    expect(calculateDiscountedPayback(100, [{ year: 1, amount: 110 }], 0.1)).toBeCloseTo(1, 6);
    expect(calculateDiscountedPayback(100, [{ year: 1, amount: 40 }], 0.05)).toBeNull();
    expect(calculateDiscountedPayback(0, [{ year: 1, amount: 40 }], 0.05)).toBeNull();
    expect(calculateDiscountedPayback(100, [{ year: 0, amount: 120 }], 0.05)).toBe(0);
  });

  it('derives unrisked metrics for Robo-Picker fixture costs and cash flows', () => {
    const robo = {
      feasibilityCost: 0,
      devCost: 1_000_000,
      validationCost: 500_000,
      commercializationCost: 1_500_000,
      discountRate: 0,
      cashFlows: [{ year: 1, amount: 8_000_000 }],
    };
    expect(totalProjectInvestment(robo)).toBe(3_000_000);
    const metrics = deriveCfoMetrics(robo);
    expect(metrics.unriskedNpv).toBe(5_000_000);
    expect(metrics.irr).toBeCloseTo((8_000_000 / 3_000_000) - 1, 5);
    expect(metrics.discountedPaybackYears).toBeCloseTo(3 / 8, 5);
  });
});
