import { describe, expect, it } from 'vitest';
import type { PrismRater } from '@/modules/projects/model';
import { isUnnamed, raterNameError, raterLabel, teamRaters } from '../raters';

const person = (id: string, name: string): PrismRater => ({ id, name, type: 'human' });
const run: PrismRater = { id: 'ai', name: 'Claude run 1', type: 'ai-generated', model: 'Claude' };

describe('raters on a PRISM evaluation', () => {
  it('lists the people, not the AI runs', () => {
    expect(teamRaters([run, person('a', 'Ana')]).map((r) => r.id)).toEqual(['a']);
  });

  it('shows a rater nobody has named by their place among the people, and "Primary Rater" is no name', () => {
    const raters = [run, person('p', 'Primary Rater'), person('b', 'Ben'), person('c', ' ')];
    expect(raters.slice(1).map((r) => raterLabel(r, raters))).toEqual(['Rater 1', 'Ben', 'Rater 3']);
    expect(raters.slice(1).map(isUnnamed)).toEqual([true, false, true]);
  });

  it('takes a name once: none, a blank one and one already on the list are refused', () => {
    const raters = [person('a', 'Ana'), person('b', 'Ben'), run];
    expect(raterNameError('  ', raters)).toBe('Enter a name');
    expect(raterNameError(' ana ', raters)).toBe('Ana is already on the list');
    expect(raterNameError('Cal', raters)).toBeNull();
    // Renaming keeps a rater's own name free, for a change of case.
    expect(raterNameError('ANA', raters, 'a')).toBeNull();
    // An AI run is not one of the people.
    expect(raterNameError('Claude run 1', raters)).toBeNull();
  });
});
