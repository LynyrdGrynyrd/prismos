import { describe, expect, it } from 'vitest';
import { mrlLag } from '../trl';

describe('mrlLag', () => {
  it('flags MRL 2 or more levels behind TRL, with the gap', () => {
    expect(mrlLag({ trl: 6, mrl: 4 })).toBe(2);
    expect(mrlLag({ trl: 7, mrl: 4 })).toBe(3);
  });

  it('does not flag a gap of 1, MRL ahead of TRL, or no MRL', () => {
    expect(mrlLag({ trl: 7, mrl: 6 })).toBeNull();
    expect(mrlLag({ trl: 9, mrl: 10 })).toBeNull();
    expect(mrlLag({ trl: 6 })).toBeNull();
  });
});
