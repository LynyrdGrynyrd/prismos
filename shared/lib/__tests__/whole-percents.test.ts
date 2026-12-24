import { describe, expect, it } from 'vitest';
import { wholePercents } from '../whole-percents';

describe('wholePercents', () => {
  it('adds to 100 where rounding each share would not', () => {
    // 25, 50, 12.5 and 12.5: rounded one by one they add to 101.
    expect(wholePercents([2, 4, 1, 1])).toEqual([25, 50, 13, 12]);
    // Three thirds add to 99 rounded.
    expect(wholePercents([1, 1, 1])).toEqual([34, 33, 33]);
  });

  it('gives the spare point to the share cut most', () => {
    // 14.3, 28.6 and 57.1: the point left goes to 28.6.
    expect(wholePercents([1, 2, 4])).toEqual([14, 29, 57]);
  });

  it('leaves exact shares alone, and is all 0 with nothing to share', () => {
    expect(wholePercents([45, 0, 55])).toEqual([45, 0, 55]);
    expect(wholePercents([0, 0])).toEqual([0, 0]);
    expect(wholePercents([])).toEqual([]);
  });
});
