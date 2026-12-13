import { describe, expect, it } from 'vitest';
import { radioArrowIndex } from '../radio-arrow';

describe('radioArrowIndex', () => {
  it('moves forward on Right and Down and back on Left and Up, wrapping at the ends', () => {
    expect(radioArrowIndex('ArrowRight', 0, 3)).toBe(1);
    expect(radioArrowIndex('ArrowDown', 2, 3)).toBe(0);
    expect(radioArrowIndex('ArrowLeft', 0, 3)).toBe(2);
    expect(radioArrowIndex('ArrowUp', 1, 3)).toBe(0);
  });

  it('ignores every other key', () => {
    expect(radioArrowIndex('Enter', 1, 3)).toBeNull();
    expect(radioArrowIndex('Home', 1, 3)).toBeNull();
  });
});
