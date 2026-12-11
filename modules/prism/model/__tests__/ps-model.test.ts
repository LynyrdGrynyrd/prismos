import { describe, expect, it } from 'vitest';
import { calculatePs } from '../prism-calculator';
import { DEFAULT_PS_MODEL, psModelLabel } from '../ps-model';

describe('DEFAULT_PS_MODEL (P-09)', () => {
  // The owner kept the 2025 conversion (2026-12-09): any change here is a decision, not a fix.
  it('stays the 2025 lookup table: 8 published points and 3 extrapolated (0, 50, 100)', () => {
    expect(DEFAULT_PS_MODEL).toEqual({
      type: 'lookup',
      lookup: [
        { score: 0, ps: 5 },
        { score: 50, ps: 35 },
        { score: 68, ps: 60 },
        { score: 72, ps: 66 },
        { score: 74, ps: 68 },
        { score: 76, ps: 70.6 },
        { score: 78.8, ps: 74 },
        { score: 81, ps: 76 },
        { score: 85, ps: 82 },
        { score: 92, ps: 90 },
        { score: 100, ps: 95 },
      ],
      linear: { slope: 1.2255, intercept: -22.56 },
    });
  });

  it("sits 15 to 18 points under Cooper's two 2026 examples, as its JSDoc records", () => {
    expect(calculatePs(71.26, DEFAULT_PS_MODEL)).toBeCloseTo(64.89, 2); // Cooper: 80.3%
    expect(calculatePs(74.88, DEFAULT_PS_MODEL)).toBeCloseTo(69.14, 2); // Cooper: 86.7%
  });

  it('is named in Settings for what it holds', () => {
    expect(psModelLabel('lookup')).toBe('Lookup table: 8 published points, 3 extrapolated');
  });
});
