import { describe, expect, it } from 'vitest';
import { studentTCdf } from '../student-t';

describe('studentTCdf', () => {
  it('matches published table values', () => {
    // t = 2.0 on 10 df: 0.96331 (Abramowitz & Stegun, Table 26.10).
    expect(studentTCdf(2, 10)).toBeCloseTo(0.963306, 6);
    // The 97.5% point on 186 df is 1.9728.
    expect(studentTCdf(1.9728, 186)).toBeCloseTo(0.975, 4);
  });

  it('is exact where a closed form exists', () => {
    // One degree of freedom is the Cauchy distribution: 1/2 + atan(t)/π.
    expect(studentTCdf(1, 1)).toBeCloseTo(0.75, 12);
    expect(studentTCdf(0, 186)).toBeCloseTo(0.5, 12);
  });

  it('is symmetric about zero and approaches the normal for large df', () => {
    for (const t of [0.3, 1.2, 2.5, 4]) expect(studentTCdf(-t, 186) + studentTCdf(t, 186)).toBeCloseTo(1, 12);
    expect(studentTCdf(1.959964, 1e7)).toBeCloseTo(0.975, 5);
  });
});
