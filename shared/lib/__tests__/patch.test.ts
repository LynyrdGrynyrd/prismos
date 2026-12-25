import { produce } from 'immer';
import { applyPatch, changesBetween, mergeEdits } from '../patch';
import type { Patch } from '../patch';

interface Item {
  name: string;
  note?: string;
  tags?: string[];
}

describe('applyPatch', () => {
  it('sets the keys it is given and keeps the others', () => {
    const result = applyPatch<Item>({ name: 'a', note: 'kept' }, { name: 'b' });
    expect(result).toEqual({ name: 'b', note: 'kept' });
  });

  it('removes an optional key set to undefined', () => {
    const result = applyPatch<Item>({ name: 'a', note: 'gone' }, { note: undefined });
    expect('note' in result).toBe(false);
  });

  it('works on an Immer draft', () => {
    const before: Item = { name: 'a', note: 'gone', tags: ['x'] };
    const after = produce(before, (draft) => { applyPatch(draft, { note: undefined, tags: ['y'] }); });
    expect(after).toEqual({ name: 'a', tags: ['y'] });
    expect(before).toEqual({ name: 'a', note: 'gone', tags: ['x'] });
  });

  it('rejects undefined for a required key', () => {
    // @ts-expect-error name is required, so a patch cannot clear it
    const patch: Patch<Item> = { name: undefined };
    expect(patch).toBeDefined();
  });
});

describe('changesBetween', () => {
  it('keeps the keys whose value changed, lists compared by content, and a cleared one as undefined', () => {
    const before = { name: 'A', tags: ['x'], date: '2026-12-01' as string | undefined, trl: 3 };
    expect(changesBetween(before, { name: 'B', tags: ['x'], date: undefined, trl: 3 })).toEqual({ name: 'B', date: undefined });
    expect('date' in changesBetween(before, { ...before, date: undefined })).toBe(true);
    expect(changesBetween(before, { ...before, tags: [...before.tags] })).toEqual({});
  });
});

describe('mergeEdits', () => {
  const row = (id: string, name: string, share = 0) => ({ id, name, share });
  const before = { title: 'A', lead: 'Pat', team: [row('1', 'Ann'), row('2', 'Bo')], tags: ['x', 'y'], dates: { gate3: '', gate4: '2027-01-01' } };

  it('puts what I changed on top of what they did', () => {
    expect(mergeEdits(before, { ...before, title: 'Mine' }, { ...before, lead: 'Theirs' })).toEqual({
      merged: { ...before, title: 'Mine', lead: 'Theirs' },
      clashes: [],
    });
  });

  it('names a field both changed, and keeps mine', () => {
    const { merged, clashes } = mergeEdits(before, { ...before, lead: 'Mine' }, { ...before, lead: 'Theirs' });
    expect([merged.lead, clashes]).toEqual(['Mine', ['lead']]);
    // The same change twice is no question.
    expect(mergeEdits(before, { ...before, lead: 'Same' }, { ...before, lead: 'Same' }).clashes).toEqual([]);
  });

  it('merges a list row by row: added, removed and changed on either side', () => {
    const mine = { ...before, team: [row('1', 'Ann', 50), row('3', 'Mine')], tags: ['y', 'mine'] };
    const theirs = { ...before, team: [row('1', 'Anna'), row('2', 'Bo'), row('4', 'Theirs')], tags: ['x', 'y', 'theirs'] };
    expect(mergeEdits(before, mine, theirs)).toEqual({
      merged: { ...before, team: [row('1', 'Anna', 50), row('4', 'Theirs'), row('3', 'Mine')], tags: ['y', 'theirs', 'mine'] },
      clashes: [],
    });
  });

  it('keeps a row one side changed and the other removed', () => {
    expect(mergeEdits(before, { ...before, team: [row('1', 'Ann')] }, { ...before, team: [row('1', 'Ann'), row('2', 'Bob')] }).merged.team).toEqual([row('1', 'Ann'), row('2', 'Bob')]);
    expect(mergeEdits(before, { ...before, team: [row('1', 'Ann'), row('2', 'Bob')] }, { ...before, team: [row('1', 'Ann')] }).merged.team).toEqual([row('1', 'Ann'), row('2', 'Bob')]);
  });

  // Two corrections of one year were both kept, and the project's value counted it twice.
  it('knows a cash flow by its year and a stakeholder by name, and asks when two rows share one', () => {
    const flows = (...rows: [number, number][]) => ({ flows: rows.map(([year, amount]) => ({ year, amount })) });
    const was = flows([1, 100], [2, 200]);
    expect(mergeEdits(was, flows([1, 250], [2, 200]), flows([1, 100], [2, 900]))).toEqual({ merged: flows([1, 250], [2, 900]), clashes: [] });
    expect(mergeEdits(was, flows([1, 250], [2, 200]), flows([1, 300], [2, 200]))).toEqual({ merged: flows([1, 250], [2, 200]), clashes: ['flows'] });
    expect(mergeEdits(was, flows([1, 100], [1, 50], [2, 200]), flows([1, 300], [2, 200])).clashes).toEqual(['flows']);
    const people = (...rows: [string, string][]) => ({ people: rows.map(([name, influence]) => ({ name, influence })) });
    expect(mergeEdits(people(['Ann', 'low']), people(['Ann', 'high']), people(['Ann', 'medium'])).clashes).toEqual(['people']);
  });

  it('leaves out a field one side cleared', () => {
    const { merged } = mergeEdits<{ a?: string; b: string; costs: Record<string, number> }>({ a: 'x', b: '', costs: { dev: 1 } }, { b: '', costs: {} }, { a: 'x', b: 'theirs', costs: { dev: 1, test: 2 } });
    expect(Object.entries(merged)).toEqual([['b', 'theirs'], ['costs', { test: 2 }]]);
    expect(Object.keys(merged.costs)).toEqual(['test']);
  });

  it('merges a record key by key', () => {
    const { merged, clashes } = mergeEdits(before, { ...before, dates: { gate3: '2026-12-31', gate4: '2027-01-01' } }, { ...before, dates: { gate3: '', gate4: '2027-02-02' } });
    expect([merged.dates, clashes]).toEqual([{ gate3: '2026-12-31', gate4: '2027-02-02' }, []]);
  });
});
