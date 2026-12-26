import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { GateReviewRecord } from '@/modules/gates/model';
import { DATA_FORMAT_KEY, PREVIOUS_DATA_KEY, STORAGE_KEYS } from '@/platform/storage/client-storage';
import { DATA_FORMAT } from '../data-format';
import { getPageOutdated, getStorageCleared, localStorageDAL, resetStorageFailuresForTests, watchSharedData } from '../dal-client';
import { demoSnapshot } from '../replace-all-snapshot';
import { replaceAll } from '../replace-all';
import { setDAL } from '@/composition/store/dal-provider';

const [demo] = DEMO_SETS;
const T0 = '2026-12-01T00:00:00.000Z';
const T1 = '2026-12-02T00:00:00.000Z';
const T2 = '2026-12-03T00:00:00.000Z';

const review = (id: string, projectId = 'p1'): GateReviewRecord => ({
  id,
  projectId,
  gateNumber: 4,
  reviewDate: '2026-12-01',
  attendees: [],
  deliverables: [],
  mustMeet: [],
  shouldMeet: [],
  decision: 'kill',
  rationale: 'No market.',
  createdAt: T0,
  updatedAt: T0,
});

const RECORDS = {
  projects: { ...makeProject({ id: 'p1' }), updatedAt: T0 },
  ideas: { ...demo.ideas[0]!, id: 'i1', updatedAt: T0 },
  gateReviews: review('r1'),
  scenarios: { id: 's1', name: 'Base', includedProjectIds: [], createdAt: T0, updatedAt: T0 },
  objectives: { ...demo.objectives[0]!, id: 'o1', updatedAt: T0 },
  scorecards: { ...demo.scorecards[0]!, id: 'c1', updatedAt: T0 },
  postLaunchReviews: {
    id: 'l1',
    projectId: 'p1',
    reviewType: 'initial' as const,
    metFinancialObjectives: true,
    reviewedBy: 'Dana',
    reviewedAt: '2026-12-01',
    createdAt: T0,
    updatedAt: T0,
  },
};
type Kind = keyof typeof RECORDS;
const KINDS = Object.keys(RECORDS) as Kind[];

type Store = { list(): Promise<{ id: string }[]>; update(id: string, record: unknown): Promise<void>; create(record: unknown): Promise<unknown>; delete(id: string): Promise<void> };
/** Every list's methods on one plain signature, so one test covers the seven. */
const storeOf = (kind: Kind) => localStorageDAL[kind] as unknown as Store;

const stored = (kind: Kind): unknown => JSON.parse(window.localStorage.getItem(STORAGE_KEYS[kind]) ?? 'null');
/** What another tab does: it writes the key without this page's DAL. */
const otherTabWrites = (kind: Kind, records: unknown[]) => window.localStorage.setItem(STORAGE_KEYS[kind], JSON.stringify(records));
/** Every key and value in storage. */
const everything = () => Object.fromEntries(Object.keys(window.localStorage).map((key) => [key, window.localStorage.getItem(key)]));

beforeEach(() => {
  resetStorageFailuresForTests();
  window.localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('localStorage DAL: a save of a record that is gone or has moved on', () => {
  it.each(KINDS)('%s: an update of a record that is not stored fails and writes nothing', async (kind) => {
    otherTabWrites(kind, [RECORDS[kind]]);
    await storeOf(kind).list();
    otherTabWrites(kind, []);

    await expect(storeOf(kind).update(RECORDS[kind].id, { ...RECORDS[kind], updatedAt: T1 })).rejects.toMatchObject({ status: 404 });

    expect(stored(kind)).toEqual([]);
  });

  it.each(KINDS)('%s: a save made from an older copy is refused, and the newer copy stays', async (kind) => {
    otherTabWrites(kind, [RECORDS[kind]]);
    await storeOf(kind).list();
    const theirs = { ...RECORDS[kind], updatedAt: T1 };
    otherTabWrites(kind, [theirs]);

    await expect(storeOf(kind).update(RECORDS[kind].id, { ...RECORDS[kind], updatedAt: T2 })).rejects.toMatchObject({ status: 409 });

    expect(stored(kind)).toMatchObject([{ updatedAt: T1 }]);
  });

  it('hands back the stored project on a refusal, and takes the next save made from it', async () => {
    otherTabWrites('projects', [RECORDS.projects]);
    await localStorageDAL.projects.list();
    otherTabWrites('projects', [{ ...RECORDS.projects, name: 'Theirs', updatedAt: T1 }]);

    await expect(localStorageDAL.projects.update('p1', { ...RECORDS.projects, updatedAt: T2 })).rejects.toMatchObject({
      status: 409,
      current: { name: 'Theirs', updatedAt: T1 },
    });
    await localStorageDAL.projects.update('p1', { ...RECORDS.projects, name: 'Mine, on theirs', updatedAt: T2 });

    expect(stored('projects')).toMatchObject([{ name: 'Mine, on theirs' }]);
  });

  it('saves twice in a row from the same page', async () => {
    otherTabWrites('ideas', [RECORDS.ideas]);
    await localStorageDAL.ideas.list();
    await localStorageDAL.ideas.update('i1', { ...RECORDS.ideas, title: 'One', updatedAt: T1 });
    await localStorageDAL.ideas.update('i1', { ...RECORDS.ideas, title: 'Two', updatedAt: T2 });

    expect(stored('ideas')).toMatchObject([{ title: 'Two' }]);
  });

  it('refuses settings made from an older copy of the portfolio', async () => {
    await localStorageDAL.portfolio.upsert({ ...demo.portfolio, updatedAt: T0 });
    const theirs = { ...demo.portfolio, settings: { ...demo.portfolio.settings, portfolioRevenue: 50_000_000 }, updatedAt: T1 };
    window.localStorage.setItem(STORAGE_KEYS.portfolio, JSON.stringify(theirs));

    await expect(localStorageDAL.portfolio.upsert({ ...demo.portfolio, updatedAt: T2 })).rejects.toMatchObject({ status: 409 });

    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEYS.portfolio)!)).toMatchObject({ settings: { portfolioRevenue: 50_000_000 } });
  });
});

describe('localStorage DAL: gateReviews.record', () => {
  const killed = { ...RECORDS.projects, status: 'killed' as const, updatedAt: T1 };

  beforeEach(async () => {
    otherTabWrites('projects', [RECORDS.projects]);
    await localStorageDAL.projects.list();
  });

  it('stores the review and the project together', async () => {
    await localStorageDAL.gateReviews.record(review('r1'), killed);

    expect(stored('gateReviews')).toMatchObject([{ id: 'r1' }]);
    expect(stored('projects')).toMatchObject([{ status: 'killed' }]);
  });

  it.each([STORAGE_KEYS.gateReviews, STORAGE_KEYS.projects])('stores neither when %s cannot be written', async (full) => {
    const before = everything();
    const setItem = Storage.prototype.setItem;
    let refuse = true;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      // The new value does not fit; the old one, put back, does.
      if (refuse && key === full && value !== before[key]) throw new DOMException('Quota exceeded', 'QuotaExceededError');
      setItem.call(this, key, value);
    });

    await expect(localStorageDAL.gateReviews.record(review('r1'), killed)).rejects.toThrow('storage is full');

    refuse = false;
    expect(everything()).toEqual(before);
  });

  it('stores neither when the project has moved on in another tab', async () => {
    otherTabWrites('projects', [{ ...RECORDS.projects, updatedAt: T1 }]);

    await expect(localStorageDAL.gateReviews.record(review('r1'), { ...killed, updatedAt: T2 })).rejects.toMatchObject({ status: 409 });

    expect(stored('gateReviews')).toBeNull();
    expect(stored('projects')).toMatchObject([{ status: 'active' }]);
  });

  it('stores neither when the project is gone', async () => {
    otherTabWrites('projects', []);

    await expect(localStorageDAL.gateReviews.record(review('r1'), killed)).rejects.toMatchObject({ status: 404 });

    expect(stored('gateReviews')).toBeNull();
  });
});

// jsdom keeps 5,000,000 characters per site, close to the 5.2 million of a browser (in Safari only of plain text).
describe('localStorage DAL: replaceAll with storage nearly full', () => {
  const plr = (length: number) => ({ ...RECORDS.postLaunchReviews, projectId: demo.projects[0]!.id, lessonsLearned: 'l'.repeat(length) });
  const bigProjects = (length: number) => demo.projects.map((project, i) => (i ? project : { ...project, description: 'd'.repeat(length) }));

  beforeEach(() => setDAL(localStorageDAL));

  it('puts everything back when the new data does not fit', async () => {
    await replaceAll({ ...demoSnapshot(demo), projects: bigProjects(3_000_000), postLaunchReviews: [plr(1_700_000)] });
    const before = everything();
    // The big new reviews are in before the objectives fail: the old projects fit only once they are out again.
    const gateReviews = [{ ...demo.gateReviews[0]!, minutesSummary: 'm'.repeat(2_900_000) }];
    const objectives = [{ ...demo.objectives[0]!, title: 'o'.repeat(2_900_000) }];

    await expect(replaceAll({ ...demoSnapshot(demo), gateReviews, objectives })).rejects.toThrow();

    expect(everything()).toEqual(before);
  });

  it('stores data that fits only once the old data is gone', async () => {
    await replaceAll({ ...demoSnapshot(demo), postLaunchReviews: [plr(4_500_000)] });

    await replaceAll({ ...demoSnapshot(demo), projects: bigProjects(4_500_000) });

    expect((await localStorageDAL.projects.list())[0]?.description).toHaveLength(4_500_000);
    expect(await localStorageDAL.postLaunchReviews.list()).toEqual([]);
  });
});

describe('localStorage DAL: saved data cleared while the page is open', () => {
  let stop = () => {};

  beforeEach(async () => {
    otherTabWrites('projects', [RECORDS.projects]);
    await localStorageDAL.projects.list();
    stop = watchSharedData(() => {});
  });
  afterEach(() => stop());

  it('refuses the next save of any kind, so no list is written short', async () => {
    window.localStorage.clear();

    await expect(localStorageDAL.projects.update('p1', { ...RECORDS.projects, updatedAt: T1 })).rejects.toThrow(/cleared/);
    await expect(localStorageDAL.ideas.create(RECORDS.ideas)).rejects.toThrow(/cleared/);
    await expect(localStorageDAL.portfolio.upsert(demo.portfolio)).rejects.toThrow(/cleared/);

    expect(everything()).toEqual({});
    expect(getStorageCleared()).toBe(true);
  });

  it('saves again once everything has been replaced', async () => {
    window.localStorage.clear();
    await expect(localStorageDAL.ideas.create(RECORDS.ideas)).rejects.toThrow(/cleared/);

    setDAL(localStorageDAL);
    await replaceAll(demoSnapshot(demo));

    expect(getStorageCleared()).toBe(false);
    await localStorageDAL.ideas.create(RECORDS.ideas);
    expect(await localStorageDAL.ideas.list()).toHaveLength(demo.ideas.length + 1);
  });
});

describe('watchSharedData', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const changed = (key: string | null) => window.dispatchEvent(new StorageEvent('storage', { key, storageArea: window.localStorage }));

  it('names the kinds another tab changed, once for a burst of writes', () => {
    const onChange = vi.fn();
    const stop = watchSharedData(onChange);

    changed(STORAGE_KEYS.projects);
    changed(STORAGE_KEYS.gateReviews);
    changed(STORAGE_KEYS.projects);
    changed('prismos-ui-settings');
    vi.runAllTimers();
    stop();
    changed(STORAGE_KEYS.projects);
    vi.runAllTimers();

    expect(onChange.mock.calls).toEqual([[['projects', 'gateReviews']]]);
  });

  it('says so instead of reloading when the saved data is gone', () => {
    otherTabWrites('projects', [RECORDS.projects]);
    const onChange = vi.fn();
    const stop = watchSharedData(onChange);

    window.localStorage.clear();
    changed(null);
    vi.runAllTimers();

    expect(onChange).not.toHaveBeenCalled();
    expect(getStorageCleared()).toBe(true);
    stop();
  });
});

// The page holds the only copy then. A tab opened after the clear stored the sample data, and this
// page read it in the copy's place.
describe('watchSharedData after a clear, with another tab open', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setDAL(localStorageDAL);
  });
  afterEach(() => vi.useRealTimers());

  /** Another tab's writes, as the browser tells this page of them. */
  const otherTab = (write: () => void, keys: (string | null)[]) => {
    write();
    for (const key of keys) window.dispatchEvent(new StorageEvent('storage', { key, storageArea: window.localStorage }));
    vi.runAllTimers();
  };
  /** This page, open with its own data; `onChange` is its reload. */
  async function openPage() {
    await replaceAll({ ...demoSnapshot(demo), projects: demo.projects.slice(0, 2), scorecards: [], gateReviews: [] });
    await Promise.all([localStorageDAL.projects.list(), localStorageDAL.ideas.list(), localStorageDAL.objectives.list(), localStorageDAL.portfolio.get()]);
    const onChange = vi.fn();
    return { held: everything(), onChange, stop: watchSharedData(onChange) };
  }

  it("keeps this page's copy, whatever the other tab stores, until it is saved again", async () => {
    const { onChange, stop } = await openPage();

    // The clear and the other tab's sample data can both be stored before the first event comes.
    otherTab(() => {
      window.localStorage.clear();
      otherTabWrites('projects', [{ ...RECORDS.projects, id: 'sample' }]);
      window.localStorage.setItem(STORAGE_KEYS.portfolio, JSON.stringify({ ...demo.portfolio, id: 'sample' }));
    }, [null, STORAGE_KEYS.projects, STORAGE_KEYS.portfolio]);

    expect(getStorageCleared()).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
    await expect(localStorageDAL.ideas.create(RECORDS.ideas)).rejects.toThrow(/cleared/);

    const mine = { ...demoSnapshot(demo), projects: demo.projects.slice(0, 2), scorecards: [], gateReviews: [] };
    await replaceAll(mine, { replacedBy: 'an open page’s data' });

    expect(getStorageCleared()).toBe(false);
    expect(stored('projects')).toHaveLength(2);
    // What the other tab had stored is not lost either.
    expect(JSON.parse(window.localStorage.getItem(PREVIOUS_DATA_KEY)!)).toMatchObject({ snapshot: { projects: [{ id: 'sample' }] } });
    stop();
  });

  it('is over once another tab, open at the same clear, has saved the same data again', async () => {
    const { held, onChange, stop } = await openPage();
    otherTab(() => window.localStorage.clear(), [null]);
    expect(getStorageCleared()).toBe(true);

    otherTab(() => Object.entries(held).forEach(([key, value]) => window.localStorage.setItem(key, value!)), Object.keys(held));

    expect(getStorageCleared()).toBe(false);
    expect(onChange).toHaveBeenCalledOnce();
    stop();
  });

  it('goes on when what the other tab saved again is older than what this page shows', async () => {
    const { held, onChange, stop } = await openPage();
    otherTab(() => window.localStorage.clear(), [null]);

    const [first, ...rest] = JSON.parse(held[STORAGE_KEYS.projects]!) as { updatedAt: string }[];
    const older = { ...held, [STORAGE_KEYS.projects]: JSON.stringify([{ ...first, updatedAt: '2000-01-01T00:00:00.000Z' }, ...rest]) };
    otherTab(() => Object.entries(older).forEach(([key, value]) => window.localStorage.setItem(key, value!)), Object.keys(older));

    expect(getStorageCleared()).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
    stop();
  });

  it('goes on when this page has an edit the other tab does not', async () => {
    const { held, onChange, stop } = await openPage();
    otherTab(() => window.localStorage.clear(), [null]);
    await expect(localStorageDAL.ideas.create(RECORDS.ideas)).rejects.toThrow(/cleared/);

    otherTab(() => Object.entries(held).forEach(([key, value]) => window.localStorage.setItem(key, value!)), Object.keys(held));

    expect(getStorageCleared()).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
    stop();
  });
});

// An older build's tab dropped every field it did not know, from every project, at its next save.
describe('localStorage DAL: data a newer build has saved', () => {
  const newer = { ...RECORDS.projects, fieldOfANewerBuild: 'x' };

  beforeEach(async () => {
    otherTabWrites('projects', [newer]);
    await localStorageDAL.projects.list();
    window.localStorage.setItem(DATA_FORMAT_KEY, '99.0.0');
  });

  it('is not saved over, by an edit, a new record, the settings or a replace', async () => {
    setDAL(localStorageDAL);
    const before = everything();
    const older = /older version of Pippin/;

    await expect(localStorageDAL.projects.update('p1', { ...RECORDS.projects, updatedAt: T1 })).rejects.toThrow(older);
    await expect(localStorageDAL.projects.create({ ...RECORDS.projects, id: 'p2' })).rejects.toThrow(older);
    await expect(localStorageDAL.projects.delete('p1')).rejects.toThrow(older);
    await expect(localStorageDAL.portfolio.upsert(demo.portfolio)).rejects.toThrow(older);
    await expect(replaceAll(demoSnapshot(demo))).rejects.toThrow(older);

    expect(everything()).toEqual(before);
    expect(getPageOutdated()).toBe(true);
  });

  it('is noticed as soon as the other tab saves it, and when the page loads', () => {
    const stop = watchSharedData(() => {});
    expect(getPageOutdated()).toBe(true);
    window.localStorage.setItem(DATA_FORMAT_KEY, DATA_FORMAT);
    window.dispatchEvent(new StorageEvent('storage', { key: DATA_FORMAT_KEY }));
    expect(getPageOutdated()).toBe(false);
    stop();
  });

  it('a save says which version it is in', async () => {
    window.localStorage.setItem(DATA_FORMAT_KEY, '1.0.0');
    await localStorageDAL.projects.update('p1', { ...RECORDS.projects, updatedAt: T1 });
    expect(window.localStorage.getItem(DATA_FORMAT_KEY)).toBe(DATA_FORMAT);
  });
});
