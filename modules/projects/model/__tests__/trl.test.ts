import { describe, expect, it } from 'vitest';
import { mrlLag, readinessText } from '../trl';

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

  it('has no gap to flag when nobody set the TRL', () => {
    expect(mrlLag({ mrl: 1 })).toBeNull();
  });
});

describe('readinessText', () => {
  it('names the levels someone set, and none that nobody did', () => {
    expect(readinessText({ trl: 7, mrl: 6 })).toBe('TRL 7 · MRL 6');
    expect(readinessText({ mrl: 3 })).toBe('TRL — · MRL 3');
    expect(readinessText({ trl: 1 })).toBe('TRL 1');
    expect(readinessText({})).toBe('—');
  });
});
