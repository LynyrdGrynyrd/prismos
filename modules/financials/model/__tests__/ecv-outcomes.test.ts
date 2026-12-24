import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { chanceOfGain, chanceOfLoss, chanceOfSuccess, ecvOutcomes, ecvSensitivity, formatChance } from '../ecv-outcomes';
import { calculateAllFinancials } from '../financial-calculator';

// Robo-Picker at Gate 3: S $8M, Pd 62.5%, Pv 80%, Pc 60%, D $600K, V $700K, C $500K; ECV $1,112,500.
const roboPicker = calculateAllFinancials(makeProject().financials, 3);
const at = (gate: number, overrides = {}) => calculateAllFinancials({ ...makeProject().financials, ...overrides }, gate);

describe('ecvOutcomes', () => {
  it('writes out Robo-Picker at Gate 3: a 30% chance of a gain, a loss otherwise', () => {
    const outcomes = ecvOutcomes(roboPicker, 3)!;
    expect(outcomes.map((o) => [o.ending, Number(o.probability.toFixed(3)), Math.round(o.value)])).toEqual([
      ['development', 0.375, -600_000],
      ['testing', 0.125, -1_300_000],
      ['market', 0.2, -1_800_000],
      ['success', 0.3, 6_200_000],
    ]);
    expect(chanceOfGain(outcomes)).toBeCloseTo(0.3, 10);
  });

  it.each([2, 3, 4, 5])('averages to the ECV at Gate %i, with probabilities that add to 1', (gate) => {
    const financials = at(gate, { actualCostByStage: { development: 120_000, testing: 30_000 } });
    const outcomes = ecvOutcomes(financials, gate)!;
    expect(outcomes.reduce((sum, o) => sum + o.probability, 0)).toBeCloseTo(1, 12);
    expect(outcomes.reduce((sum, o) => sum + o.probability * o.value, 0)).toBeCloseTo(financials.ecv!, 4);
  });

  it('has none where there is no ECV', () => {
    expect(ecvOutcomes(at(1), 1)).toBeNull();
    expect(ecvOutcomes(at(3, { cashFlows: [] }), 3)).toBeNull();
  });
});

describe('chanceOfGain', () => {
  it('does not count an ending that only breaks even', () => {
    expect(
      chanceOfGain([
        { ending: 'development', probability: 0.4, value: 0 },
        { ending: 'success', probability: 0.6, value: 100 },
      ]),
    ).toBe(0.6);
  });
});

describe('chanceOfLoss', () => {
  it('is 70% for Robo-Picker, losing $1.8M at most', () => {
    expect(chanceOfLoss(ecvOutcomes(roboPicker, 3)!)).toEqual({ text: '70%', most: 1_800_000 });
  });

  // Pv 61% x Pc 50% is a 30.5% chance of a gain: rounded apart, 31% and 70% would add to 101.
  it('adds to 100 with the chance of a gain as shown', () => {
    const outcomes = ecvOutcomes(at(4, { probabilityValidationSuccess: 0.61, probabilityCommercialSuccess: 0.5 }), 4)!;
    expect(formatChance(chanceOfGain(outcomes))).toBe('31%');
    expect(chanceOfLoss(outcomes)?.text).toBe('69%');
  });

  it('leaves out an ending that breaks even, and one that cannot happen', () => {
    // Development is paid for and Pv is 100%: a failed Development loses $0, and Testing cannot fail.
    const paid = at(3, { actualCostByStage: { development: 600_000 }, probabilityValidationSuccess: 1, validationCost: 9_000_000 });
    expect(chanceOfLoss(ecvOutcomes(paid, 3)!.filter((o) => o.ending !== 'market' && o.ending !== 'success'))).toBeNull();
    expect(chanceOfLoss(ecvOutcomes(at(5, { probabilityCommercialSuccess: 1 }), 5)!)).toBeNull();
  });
});

describe('formatChance', () => {
  it.each([[0, '0%'], [0.004, '<1%'], [0.305, '31%'], [0.996, '>99%'], [1, '100%'], [0.7 + 0.2 + 0.1, '100%']])('shows %s as %s', (probability, text) => {
    expect(formatChance(probability)).toBe(text);
  });
});

describe('chanceOfSuccess', () => {
  it('multiplies the chances of the stages still ahead', () => {
    expect([2, 3, 4, 5].map((gate) => Number(chanceOfSuccess(roboPicker, gate).toFixed(3)))).toEqual([0.24, 0.3, 0.48, 0.6]);
  });
});

describe('ecvSensitivity', () => {
  it('finds how low Pc and the payoff can go before Robo-Picker is worth nothing', () => {
    const { breakEvenPc, breakEvenPayoff } = ecvSensitivity(roboPicker, 3)!;
    // Costs weigh $1,287,500: over 8M x 0.5 that is Pc 32.2%, over 0.3 a payoff of $4.29M.
    expect(breakEvenPc).toBeCloseTo(0.3219, 4);
    expect(breakEvenPayoff).toBeCloseTo(4_291_667, 0);
    expect(at(3, { probabilityCommercialSuccess: breakEvenPc! }).ecv).toBeCloseTo(0, 4);
  });

  it('has no break-even Pc when even a sure market would not pay', () => {
    const { breakEvenPc } = ecvSensitivity(at(3, { devCost: 20_000_000 }), 3)!;
    expect(breakEvenPc).toBeNull();
  });

  it('takes a year of waiting off the payoff and the launch cost at the discount rate', () => {
    const { ecvAfterYearsWait } = ecvSensitivity(roboPicker, 3)!;
    expect(ecvAfterYearsWait(0)).toBeCloseTo(1_112_500, 5);
    // (2,400,000 - 250,000) / 1.05 - 437,500 - 600,000
    expect(ecvAfterYearsWait(1)).toBeCloseTo(2_150_000 / 1.05 - 1_037_500, 5);
  });

  it('has nothing to say where there is no ECV', () => {
    expect(ecvSensitivity(at(1), 1)).toBeNull();
  });
});
