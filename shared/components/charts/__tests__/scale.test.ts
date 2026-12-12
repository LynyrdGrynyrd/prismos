import { describe, expect, it } from 'vitest';
import { linearScale, roundStep, ticksWithin } from '../scale';

describe('chart scales', () => {
  it('maps a domain onto a range, flipped when the range runs backward', () => {
    const y = linearScale([-500, 2000], [352, 16]);
    expect(y(-500)).toBe(352);
    expect(y(2000)).toBe(16);
    expect(y(0)).toBeCloseTo(284.8);
  });

  it('puts every value at the middle of a domain with no width', () => {
    expect(linearScale([5, 5], [0, 100])(5)).toBe(50);
  });

  it('steps 1, 2 or 5 times a power of ten, about five to the range', () => {
    expect(roundStep(-100, 2000)).toBe(500);
    expect(roundStep(242_200, 2_600_000)).toBe(500_000);
    expect(roundStep(0, 7)).toBe(2);
  });

  it('never steps finer than a currency tick prints', () => {
    // $1.00M to $1.02M would step $5K, which "$1M" cannot show; it steps $100K.
    expect(roundStep(1_000_000, 1_020_000)).toBe(100_000);
  });

  it('lists the multiples of the step inside the range, ends included', () => {
    expect(ticksWithin(-500, 2000, 500)).toEqual([-500, 0, 500, 1000, 1500, 2000]);
    expect(ticksWithin(242_200, 2_600_000, 500_000)).toEqual([500_000, 1_000_000, 1_500_000, 2_000_000, 2_500_000]);
  });
});
