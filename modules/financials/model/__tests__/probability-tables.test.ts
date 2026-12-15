import { describe, expect, it } from 'vitest';
import { commercialProbabilityFromTable, developmentProbability, LEVERAGE_LEVELS, PRODUCT_ADVANTAGE_LEVELS } from '../probability-tables';

describe("Cooper's Table 1: Pc from product advantage and resource leverage & newness", () => {
  // Cooper (2023), IEEE EMR 51(2), Table 1 (journal p.83), as read from the page image in the registry.
  it.each([
    ['high', 'me-too', 0.27],
    ['high', 'somewhat-superior', 0.616],
    ['high', 'customer-energizer', 0.885],
    ['moderate', 'me-too', 0.107],
    ['moderate', 'somewhat-superior', 0.369],
    ['moderate', 'customer-energizer', 0.717],
    ['low', 'me-too', 0.031],
    ['low', 'somewhat-superior', 0.168],
    ['low', 'customer-energizer', 0.478],
  ] as const)('%s leverage, %s → %s', (leverage, advantage, pc) => {
    expect(commercialProbabilityFromTable(advantage, leverage)).toBeCloseTo(pc, 10);
  });

  it('has three levels on each side, in the table order', () => {
    expect(PRODUCT_ADVANTAGE_LEVELS).toEqual(['me-too', 'somewhat-superior', 'customer-energizer']);
    expect(LEVERAGE_LEVELS).toEqual(['low', 'moderate', 'high']);
  });
});

describe('Pd = Pt / Pv', () => {
  it("gives the paper's case: 0.50 / 0.80 = 0.625", () => {
    expect(developmentProbability(0.5, 0.8)).toBeCloseTo(0.625, 10);
  });

  it('has no Pd when Pv is 0 or below Pt, as Pd cannot pass 100%', () => {
    expect(developmentProbability(0.5, 0)).toBeNull();
    expect(developmentProbability(0.6, 0.5)).toBeNull();
    expect(developmentProbability(0.5, 0.5)).toBe(1);
  });
});
