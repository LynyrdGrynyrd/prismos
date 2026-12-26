import { describe, expect, it } from 'vitest';
import { calculateEcvForGate } from '../financial-calculator';
import { GroupEstimateSchema, estimateSource, groupAverage, type GroupEstimate } from '../group-estimate';

const ROUND_1 = [0.35, 0.4, 0.45, 0.5, 0.5, 0.6];

const estimate = (change: Partial<GroupEstimate> = {}): GroupEstimate => ({
  id: 'g1',
  probability: 'pc',
  people: ['Ana', 'Ben', 'Chi', 'Dov', 'Eva', 'Finn'],
  rounds: [ROUND_1],
  before: 0.6,
  usedAt: '2026-12-25T10:00:00.000Z',
  ...change,
});

const chances = (pc: number, groupEstimates?: GroupEstimate[]) => ({
  probabilityFeasibilitySuccess: 0.8,
  probabilityDevelopmentSuccess: 0.625,
  probabilityValidationSuccess: 0.8,
  probabilityCommercialSuccess: pc,
  ...(groupEstimates && { groupEstimates }),
});

describe('groupAverage', () => {
  it('is the plain mean, to a tenth of a percent', () => {
    expect(groupAverage([ROUND_1])).toBe(0.467);
    // 27.75% goes up: the fractions' own sum falls just short of it.
    expect(groupAverage([[0.2, 0.21, 0.32, 0.38]])).toBe(0.278);
  });

  it("takes the last round alone, and is null before anyone's answer", () => {
    expect(groupAverage([ROUND_1, [0.4, 0.45]])).toBe(0.425);
    expect(groupAverage([[]])).toBeNull();
    expect(groupAverage([])).toBeNull();
  });

  // Cooper's Robo-Picker case at Gate 3, worked by hand: 8M x 0.2335 - 250K - 437.5K - 600K.
  it('puts the Robo-Picker ECV at $580,500 for a Pc of 46.7%, and leaves $1,112,500 for its own 60%', () => {
    const ecvAt = (pc: number) => calculateEcvForGate(3, { s: 8_000_000, pc, pd: 0.625, pv: 0.8, pf: 0.8, c: 500_000, v: 700_000, d: 600_000, f: 0 });
    expect(ecvAt(groupAverage([ROUND_1])!)).toBeCloseTo(580_500, 2);
    expect(ecvAt(0.6)).toBeCloseTo(1_112_500, 2);
  });
});

describe('estimateSource', () => {
  it('names the group estimate a value came from, until another value is typed', () => {
    expect(estimateSource(chances(0.467, [estimate()]), 'pc')).toEqual(estimate());
    expect(estimateSource(chances(0.5, [estimate()]), 'pc')).toBeUndefined();
    expect(estimateSource(chances(0.467), 'pc')).toBeUndefined();
  });

  it('answers for its own probability, from the latest estimate of it', () => {
    const later = estimate({ id: 'g2', rounds: [[0.4, 0.5]], usedAt: '2026-12-26T10:00:00.000Z' });
    expect(estimateSource(chances(0.467, [estimate()]), 'pd')).toBeUndefined();
    // A merge of two people's lists can put the later one first.
    expect(estimateSource(chances(0.45, [later, estimate()]), 'pc')).toEqual(later);
    expect(estimateSource(chances(0.467, [later, estimate()]), 'pc')).toBeUndefined();
  });
});

it('holds no estimate without a round, and none outside 0 to 1', () => {
  expect(GroupEstimateSchema.safeParse(estimate()).success).toBe(true);
  expect(GroupEstimateSchema.safeParse(estimate({ rounds: [] })).success).toBe(false);
  expect(GroupEstimateSchema.safeParse(estimate({ rounds: [[]] })).success).toBe(false);
  expect(GroupEstimateSchema.safeParse(estimate({ rounds: [[45]] })).success).toBe(false);
});
