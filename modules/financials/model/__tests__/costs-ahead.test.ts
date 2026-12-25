import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { beforeSpending, costsAhead } from '../costs-ahead';
import { calculateAllFinancials } from '../financial-calculator';

// Robo-Picker: F $100K, D $600K, V $700K, C $500K.
const roboPicker = makeProject().financials;
const spent = (actualCostByStage: Record<string, number>) => ({ ...roboPicker, actualCostByStage });

describe('costsAhead', () => {
  it.each([
    [1, 1_900_000],
    [2, 1_900_000],
    [3, 1_800_000],
    [4, 1_200_000],
    [5, 500_000],
  ])('counts at Gate %i the costs its formula counts: $%i', (gate, total) => {
    expect(costsAhead(roboPicker, gate).total).toBe(total);
  });

  it('takes out what the current stage has spent, and never goes below zero', () => {
    expect(costsAhead(spent({ development: 450_000 }), 3)).toMatchObject({ devCost: 150_000, total: 1_350_000 });
    expect(costsAhead(spent({ development: 900_000 }), 3)).toMatchObject({ devCost: 0, total: 1_200_000 });
  });

  it('ignores spend on a stage already behind the gate', () => {
    expect(costsAhead(spent({ development: 600_000 }), 4).total).toBe(1_200_000);
  });
});

describe('the ECV and the PI on the costs still ahead', () => {
  it('raises Robo-Picker from $1,112,500 to $1,412,500 with half of Development spent, over $1.5M left', () => {
    const { ecv, resourcesRemaining, productivityIndex } = calculateAllFinancials(spent({ development: 300_000 }), 3);
    expect(ecv).toBeCloseTo(1_412_500, 5);
    expect(resourcesRemaining).toBe(1_500_000);
    expect(productivityIndex).toBeCloseTo(0.9417, 4);
  });

  it('divides the published Robo-Picker case by D + V + C: PI 0.62', () => {
    expect(calculateAllFinancials(roboPicker, 3).productivityIndex).toBeCloseTo(0.618, 3);
  });

  it('keeps person-days as entered: no cost gives them', () => {
    const inDays = { ...roboPicker, resourcesRemaining: 1_000, resourcesRemainingUnit: 'person-days' as const };
    expect(calculateAllFinancials(inDays, 3)).toMatchObject({ resourcesRemaining: 1_000 });
  });

  it('gives no ECV and no PI without a cash flow, not the costs as a loss', () => {
    const result = calculateAllFinancials({ ...roboPicker, cashFlows: [] }, 3);
    expect(result.ecv).toBeNull();
    expect('productivityIndex' in result).toBe(false);
  });
});

describe('beforeSpending', () => {
  it('puts the money spent back, and counts an overrun at what it cost', () => {
    const restored = beforeSpending(spent({ development: 900_000, testing: 100_000 }));
    expect(restored).toMatchObject({ devCost: 900_000, validationCost: 700_000 });
    expect('actualCostByStage' in restored).toBe(false);
  });
});
