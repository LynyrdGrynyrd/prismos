import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { useStore } from '@/composition/store';
import { setDAL } from '@/composition/store/dal-provider';
import { clearSharedData, PREVIOUS_DATA_KEY, REVIEWER_NAME_KEY, SHARED_DATA_KEYS } from '@/platform/storage/client-storage';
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
  useStore.setState({ viewer: null });
  window.localStorage.clear();
  window.sessionStorage.clear();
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

describe('the copy in DB mode', () => {
  const signedIn = (id: string | null) => useStore.setState({ viewer: id === null ? null : { id, name: id } });

  beforeEach(async () => {
    await replaceAll(demoSnapshot(materials));
    auth.enabled = true;
    signedIn('dana');
    // The stand-in for a server's answer: what is stored now, and a replace that works.
    setDAL({ ...localStorageDAL, replaceAll: async () => undefined });
  });

  it('stays in the tab through a reload, for the member who made it', async () => {
    expect(await replaceAll(nothing, { replacedBy: 'a.json' })).toBe(true);
    const copy = readPreviousData();
    expect(window.localStorage.getItem(PREVIOUS_DATA_KEY)).toBeNull();

    vi.resetModules();
    const [reloaded, { useStore: store }] = await Promise.all([import('../previous-data'), import('@/composition/store')]);
    // Settings asks before the page knows who is signed in.
    expect(reloaded.getPreviousDataInfo()).toBeNull();
    store.setState({ viewer: { id: 'dana', name: 'Dana' } });
    expect(reloaded.getPreviousDataInfo()).toMatchObject({ replacedBy: 'a.json', projects: materials.projects.length, isUpdate: false, untilReload: false });
    expect(reloaded.readPreviousData()).toEqual(copy);

    reloaded.deletePreviousData();
    expect(reloaded.readPreviousData()).toBeNull();
    expect(window.sessionStorage).toHaveLength(0);
  });

  it('is never shown to whoever signs in next, in this page or after a reload', async () => {
    await replaceAll(nothing, { replacedBy: 'a.json' });
    expect(getPreviousDataInfo()).not.toBeNull();
    const listener = vi.fn();
    const stop = subscribePreviousData(listener);

    signedIn('eve');

    expect(listener).toHaveBeenCalled();
    expect([getPreviousDataInfo(), readPreviousData()]).toEqual([null, null]);
    stop();
  });

  it('goes when the member signs out', async () => {
    await replaceAll(nothing, { replacedBy: 'a.json' });
    expect(window.sessionStorage).toHaveLength(1);
    clearSharedData();
    expect(window.sessionStorage).toHaveLength(0);
  });

  it('without room in the tab, the page holds it until a reload and says so', async () => {
    await replaceAll(nothing, { replacedBy: 'small.json' });
    const original = Storage.prototype.setItem;
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (this === window.sessionStorage) throw new DOMException('Quota exceeded', 'QuotaExceededError');
      original.call(this, key, value);
    });
    onTestFinished(() => setItem.mockRestore());

    expect(await replaceAll(nothing, { replacedBy: 'big.json' })).toBe(true);

    expect(getPreviousDataInfo()).toMatchObject({ replacedBy: 'big.json', untilReload: true });
    expect(readPreviousData()).toMatchObject({ replacedBy: 'big.json' });
    // The older copy must not come back in its place after the reload.
    expect(window.sessionStorage).toHaveLength(0);
    signedIn('eve');
    expect(readPreviousData()).toBeNull();
  });
});

// jsdom keeps 5,000,000 characters per site, close to the 5.2 million of a browser. Safari holds as many
// only of plain text: half once a text has one character past U+00FF.
describe('hasRoomForCopy', () => {
  const big = (length: number) => ({
    ...demoSnapshot(materials),
    projects: materials.projects.map((project, i) => (i ? project : { ...project, description: 'd'.repeat(length) })),
  });

  /** jsdom names itself Safari's vendor, and counts characters as Chrome does. */
  function madeBy(vendor: string): void {
    const spy = vi.spyOn(navigator, 'vendor', 'get').mockReturnValue(vendor);
    onTestFinished(() => spy.mockRestore());
  }

  it('says whether the new data and the copy fit together, as the replace then finds', async () => {
    madeBy('Google Inc.');
    await replaceAll(big(2_000_000));
    expect(hasRoomForCopy(big(1_500_000))).toBe(true);
    expect(hasRoomForCopy(big(3_500_000))).toBe(false);
    expect(Object.keys(window.localStorage).filter((key) => key.includes('room'))).toEqual([]);

    await expect(replaceAll(big(3_500_000), { replacedBy: 'a.json' })).rejects.toThrow();
    expect(await replaceAll(big(1_500_000), { replacedBy: 'a.json' })).toBe(true);
  });

  /** Storage that holds what Safari's does: 5 MB, at 2 bytes a character in a text with one past U+00FF, else 1. */
  function asSafari(): void {
    const bytes = (text: string) => text.length * (/[\u0100-\uffff]/.test(text) ? 2 : 1);
    const original = Storage.prototype.setItem;
    madeBy('Apple Computer, Inc.');
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      const others = Object.entries(this).filter(([stored]) => stored !== key);
      if ([...others, [key, value]].flat().reduce((sum, text) => sum + bytes(text), 0) > 5 * 1024 * 1024) throw new DOMException('Quota exceeded', 'QuotaExceededError');
      original.call(this, key, value);
    });
    onTestFinished(() => setItem.mockRestore());
  }
  // The demo set holds a "Δ" and a "≥".
  const plain = (snapshot: ReturnType<typeof big>) => JSON.parse(JSON.stringify(snapshot).replace(/[\u0100-\uffff]/g, '-')) as typeof snapshot;

  it('in Safari counts a text with one wide character twice', async () => {
    asSafari();
    await replaceAll(big(1_500_000));
    expect(hasRoomForCopy(big(1_500_000))).toBe(false);
    await expect(replaceAll(big(1_500_000), { replacedBy: 'a.json' })).rejects.toThrow();

    expect(hasRoomForCopy(big(500_000))).toBe(true);
    expect(await replaceAll(big(500_000), { replacedBy: 'a.json' })).toBe(true);
  });

  it('in Safari counts plain text once', async () => {
    asSafari();
    await replaceAll(plain(big(1_500_000)));
    expect(hasRoomForCopy(plain(big(1_500_000)))).toBe(true);
    expect(await replaceAll(plain(big(1_500_000)), { replacedBy: 'a.json' })).toBe(true);
  });

  it('in Safari counts plain projects twice in the copy, one text with what is not plain', async () => {
    asSafari();
    const mixed = { ...demoSnapshot(materials), projects: plain(big(1_800_000)).projects };
    await replaceAll(mixed);
    expect(hasRoomForCopy(mixed)).toBe(false);
    await expect(replaceAll(mixed, { replacedBy: 'a.json' })).rejects.toThrow();
  });
});
