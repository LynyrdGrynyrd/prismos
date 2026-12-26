import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { setDAL } from '@/composition/store/dal-provider';
import { PREVIOUS_DATA_KEY, REVIEWER_NAME_KEY, SHARED_DATA_KEYS } from '@/platform/storage/client-storage';
import { localStorageDAL, resetStorageFailuresForTests } from '../dal-client';
import { deletePreviousData, getPreviousDataInfo, hasRoomForCopy, readPreviousData, subscribePreviousData } from '../previous-data';
import { replaceAll } from '../replace-all';
import { demoSnapshot, emptySnapshot } from '../replace-all-snapshot';

const auth = vi.hoisted(() => ({ enabled: false }));
vi.mock('@/platform/runtime/auth-flag', () => ({ isAuthEnabled: () => auth.enabled }));

const [materials, cooper] = DEMO_SETS;
if (!cooper) throw new Error('these tests need two demo sets');
const nothing = emptySnapshot(materials.portfolio.settings);
const VERSIONS = { projects: '0 0', ideas: '0 0', portfolio: '0 0', gateReviews: '0 0', scenarios: '0 0', postLaunchReviews: '0 0', objectives: '0 0', scorecards: '0 0' };
const stored = () => Object.fromEntries(SHARED_DATA_KEYS.map((key) => [key, window.localStorage.getItem(key)]));

beforeEach(async () => {
  auth.enabled = false;
  window.localStorage.clear();
  resetStorageFailuresForTests();
  deletePreviousData();
  setDAL(localStorageDAL);
});

describe('the copy a replace keeps', () => {
  it('holds everything that was replaced, reviewer name included, and puts it back', async () => {
    await replaceAll(demoSnapshot(materials));
    window.localStorage.setItem(REVIEWER_NAME_KEY, 'Dana');
    const before = stored();

    expect(await replaceAll(nothing, { replacedBy: 'Clear All Data', forgetBrowserData: true })).toBe(true);
    expect(await localStorageDAL.projects.list()).toEqual([]);
    expect(window.localStorage.getItem(REVIEWER_NAME_KEY)).toBeNull();

    const copy = readPreviousData();
    if (!copy || 'writes' in copy) throw new Error('the copy is of a replace');
    expect(copy.replacedBy).toBe('Clear All Data');
    await replaceAll(copy.snapshot, { replacedBy: 'Undo', browserData: copy.browserData });

    expect(stored()).toEqual(before);
    expect(window.localStorage.getItem(REVIEWER_NAME_KEY)).toBe('Dana');
  });

  it('is only the last one: each replace takes the place of the copy before it', async () => {
    await replaceAll(demoSnapshot(materials));
    await replaceAll(demoSnapshot(cooper!), { replacedBy: 'a.json' });
    await replaceAll(nothing, { replacedBy: 'b.json' });

    expect(getPreviousDataInfo()).toMatchObject({ replacedBy: 'b.json', projects: cooper!.projects.length });
  });

  it('is not kept when nothing was stored, nor when none was asked for', async () => {
    expect(await replaceAll(demoSnapshot(materials), { replacedBy: 'a.json' })).toBe(false);
    expect(getPreviousDataInfo()).toBeNull();

    await replaceAll(demoSnapshot(cooper!), { replacedBy: 'b.json' });
    expect(await replaceAll(nothing)).toBe(false);
    expect(window.localStorage.getItem(PREVIOUS_DATA_KEY)).toBeNull();
    expect(getPreviousDataInfo()).toBeNull();
  });

  it('a replace that fails keeps the data and the older copy as they were', async () => {
    await replaceAll(demoSnapshot(materials));
    await replaceAll(demoSnapshot(cooper!), { replacedBy: 'a.json' });
    const [data, copy] = [stored(), window.localStorage.getItem(PREVIOUS_DATA_KEY)];
    const original = Storage.prototype.setItem;
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === PREVIOUS_DATA_KEY && value !== copy) throw new DOMException('Quota exceeded', 'QuotaExceededError');
      original.call(this, key, value);
    });

    await expect(replaceAll(nothing, { replacedBy: 'b.json' })).rejects.toThrow('storage is full');

    setItem.mockRestore();
    expect(stored()).toEqual(data);
    expect(window.localStorage.getItem(PREVIOUS_DATA_KEY)).toBe(copy);
  });

  it('stops the replace when what is stored cannot be read', async () => {
    const write = vi.fn();
    setDAL({ ...localStorageDAL, scenarios: { ...localStorageDAL.scenarios, list: vi.fn().mockRejectedValue(new Error('500')) }, replaceAll: write });

    await expect(replaceAll(nothing, { replacedBy: 'a.json' })).rejects.toThrow('500');

    expect(write).not.toHaveBeenCalled();
  });

  it('tells the screens when it changes, here or in another tab', async () => {
    await replaceAll(demoSnapshot(materials));
    const listener = vi.fn();
    const stop = subscribePreviousData(listener);

    await replaceAll(nothing, { replacedBy: 'a.json' });
    expect(listener).toHaveBeenCalledTimes(1);

    window.localStorage.removeItem(PREVIOUS_DATA_KEY);
    window.dispatchEvent(new StorageEvent('storage', { key: PREVIOUS_DATA_KEY }));
    expect(listener).toHaveBeenCalledTimes(2);
    expect(getPreviousDataInfo()).toBeNull();
    stop();
  });

  it('in DB mode the page holds it, and storage does not', async () => {
    await replaceAll(demoSnapshot(materials));
    auth.enabled = true;
    const write = vi.fn(async () => undefined);
    setDAL({ ...localStorageDAL, replaceAll: write });

    expect(await replaceAll(nothing, { replacedBy: 'a.json' })).toBe(true);

    expect(getPreviousDataInfo()).toMatchObject({ projects: materials.projects.length, isUpdate: false });
    expect(window.localStorage.getItem(PREVIOUS_DATA_KEY)).toBeNull();
    deletePreviousData();
    expect(readPreviousData()).toBeNull();
  });

  // A colleague's save between the two requests was deleted, and the copy for Undo was without it.
  it('in DB mode the replace names the versions from before the copy was read', async () => {
    await replaceAll(demoSnapshot(materials));
    auth.enabled = true;
    let saves = 1;
    const write = vi.fn(async () => undefined);
    setDAL({
      ...localStorageDAL,
      // A colleague saves while the last list is on its way.
      scorecards: { ...localStorageDAL.scorecards, list: async () => (saves++, []) },
      replaceAll: write,
      team: {
        versions: async () => ({ viewer: { id: 'd1', name: 'Dana', role: 'director' }, versions: { ...VERSIONS, projects: `11 ${saves}` } }),
        read: vi.fn(),
      },
    });

    await replaceAll(nothing, { replacedBy: 'a.json' });

    expect(saves).toBe(2);
    expect(write).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ replacedBy: 'a.json' }), JSON.stringify({ ...VERSIONS, projects: '11 1' }));
  });
});

// jsdom keeps 5,000,000 characters per site, close to the 5.2 million of a browser.
describe('hasRoomForCopy', () => {
  const big = (length: number) => ({
    ...demoSnapshot(materials),
    projects: materials.projects.map((project, i) => (i ? project : { ...project, description: 'd'.repeat(length) })),
  });

  it('says whether the new data and the copy fit together, as the replace then finds', async () => {
    await replaceAll(big(2_000_000));
    expect(hasRoomForCopy(big(1_500_000))).toBe(true);
    expect(hasRoomForCopy(big(3_500_000))).toBe(false);
    expect(Object.keys(window.localStorage).filter((key) => key.includes('room'))).toEqual([]);

    await expect(replaceAll(big(3_500_000), { replacedBy: 'a.json' })).rejects.toThrow();
    expect(await replaceAll(big(1_500_000), { replacedBy: 'a.json' })).toBe(true);
  });
});
