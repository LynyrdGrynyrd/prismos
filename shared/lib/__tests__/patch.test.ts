import { produce } from 'immer';
import { applyPatch, changesBetween } from '../patch';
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
