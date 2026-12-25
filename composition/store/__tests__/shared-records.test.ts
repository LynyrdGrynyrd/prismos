import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataAccessLayer } from '@/composition/data/dal';
import { localStorageDAL, resetStorageFailuresForTests } from '@/composition/data/dal-client';
import type { SharedData } from '@/composition/data/shared-data';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { useStore, type AppStore } from '@/composition/store';
import { DalHttpError, resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { reloadSharedData } from '@/composition/store/reload-shared-data';
import type { PostLaunchReview } from '@/modules/gates/model';
import type { Scenario } from '@/modules/scenarios/model/scenario';
import { flushQueuedPrismProjectWrites, resetPrismProjectWriteQueueForTests } from '@/modules/projects/state';
import { STORAGE_KEYS } from '@/platform/storage/client-storage';

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

const [demo] = DEMO_SETS;
const STAMP = '2026-12-01T00:00:00.000Z';
const scenario: Scenario = { id: 's1', name: 'Base case', includedProjectIds: [], createdAt: STAMP, updatedAt: STAMP };
const postLaunch: PostLaunchReview = {
  id: 'plr1',
  projectId: demo.projects[0]!.id,
  reviewType: 'initial',
  metFinancialObjectives: true,
  reviewedBy: 'Dana',
  reviewedAt: '2026-12-01',
  createdAt: STAMP,
  updatedAt: STAMP,
};
const STORED = {
  projects: demo.projects,
  ideas: demo.ideas,
  gateReviews: demo.gateReviews,
  scenarios: [scenario],
  postLaunchReviews: [postLaunch],
  objectives: demo.objectives,
  scorecards: demo.scorecards,
};

/** Each list's place in the store. */
const LISTS = {
  projects: 'prismProjects',
  ideas: 'prismIdeas',
  gateReviews: 'gateReviews',
  scenarios: 'scenarios',
  postLaunchReviews: 'postLaunchReviews',
  objectives: 'objectives',
  scorecards: 'scorecards',
} as const satisfies Record<Exclude<SharedData, 'portfolio'>, keyof AppStore>;
type ListKind = keyof typeof LISTS;
const LIST_KINDS = Object.keys(LISTS) as ListKind[];

const inStore = (kind: ListKind) => useStore.getState()[LISTS[kind]] as { id: string }[];
const inStorage = (key: string): unknown => JSON.parse(window.localStorage.getItem(key) ?? 'null');

/** The localStorage DAL with some of one kind's methods replaced. */
function dalWith<K extends Exclude<keyof DataAccessLayer, 'team'>>(kind: K, methods: Partial<DataAccessLayer[K]>): DataAccessLayer {
  return { ...localStorageDAL, [kind]: { ...localStorageDAL[kind], ...methods } };
}
const refuse = (status: number) => vi.fn().mockRejectedValue(new DalHttpError(`DAL API error ${status}`, status));

beforeEach(async () => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  window.localStorage.clear();
  resetStorageFailuresForTests();
  resetPrismProjectWriteQueueForTests();
  for (const [kind, records] of Object.entries(STORED)) {
    window.localStorage.setItem(STORAGE_KEYS[kind as ListKind], JSON.stringify(records));
  }
  window.localStorage.setItem(STORAGE_KEYS.portfolio, JSON.stringify(demo.portfolio));
  setDAL(localStorageDAL);
  await reloadSharedData();
});
afterEach(() => {
  resetPrismProjectWriteQueueForTests();
  resetDALForTests();
  vi.restoreAllMocks();
});

describe('a failed load', () => {
  it.each(LIST_KINDS)('%s: keeps what the store held and names the kind, until a load works', async (kind) => {
    const held = inStore(kind);
    expect(held.length).toBeGreaterThan(0);
    setDAL(dalWith(kind, { list: refuse(500) }));

    await reloadSharedData([kind]);

    expect(useStore.getState().loadFailures).toEqual([kind]);
    expect(inStore(kind).map((record) => record.id)).toEqual(held.map((record) => record.id));

    setDAL(localStorageDAL);
    await reloadSharedData([kind]);
    expect(useStore.getState().loadFailures).toEqual([]);
  });

  it.each([
    ['gateReviews', 'isGateReviewsHydrated'],
    ['scenarios', 'isScenariosHydrated'],
    ['postLaunchReviews', 'isPostLaunchReviewsHydrated'],
  ] as const)('%s: a first load that fails is not "loaded"', async (kind, flag) => {
    useStore.setState({ [LISTS[kind]]: [], [flag]: false });
    setDAL(dalWith(kind, { list: refuse(500) }));

    await reloadSharedData([kind]);

    expect(useStore.getState()[flag]).toBe(false);
  });

  it('the portfolio: keeps the settings, and refuses to save over the ones it could not read', async () => {
    const settings = useStore.getState().portfolioSettings;
    const upsert = vi.fn().mockResolvedValue(undefined);
    setDAL(dalWith('portfolio', { get: refuse(500), upsert }));

    await reloadSharedData(['portfolio']);
    const saved = await useStore.getState().updateNpviLookbackYears(9);

    expect(useStore.getState().loadFailures).toEqual(['portfolio']);
    expect(saved).toBe(false);
    expect(upsert).not.toHaveBeenCalled();
    expect(useStore.getState().portfolioSettings).toEqual(settings);
    expect(toast.error).toHaveBeenCalledWith('The portfolio settings could not be loaded, so they cannot be saved. Try again first.');
  });

  it('one failed list leaves the others loaded', async () => {
    useStore.setState({ prismIdeas: [], prismProjects: [] });
    setDAL(dalWith('ideas', { list: refuse(500) }));

    await reloadSharedData();

    expect(useStore.getState().loadFailures).toEqual(['ideas']);
    expect(inStore('projects')).toHaveLength(demo.projects.length);
  });
});

describe('a failed save', () => {
  const store = () => useStore.getState();
  const idea = { ...demo.ideas[0]!, id: 'new-idea', title: 'New idea' };
  const objective = { ...demo.objectives[0]!, id: 'new-objective', title: 'New objective' };
  const { id: _i, createdAt: _c, updatedAt: _u, ...newPostLaunch } = postLaunch;
  const rater = { ...demo.scorecards[0]!.raters[0]!, id: 'new-rater' };
  const { projectId, kind, gateNumber } = demo.scorecards[0]!;

  it.each<[string, ListKind, 'create' | 'update' | 'delete', () => unknown]>([
    ['a new idea', 'ideas', 'create', () => store().addPrismIdea(idea)],
    ['an idea edit', 'ideas', 'update', () => store().updatePrismIdea(demo.ideas[0]!.id, { title: 'Renamed' })],
    ['a new scenario', 'scenarios', 'create', () => store().createScenario('New')],
    ['a scenario edit', 'scenarios', 'update', () => store().updateScenario('s1', { name: 'Renamed' })],
    ['a scenario delete', 'scenarios', 'delete', () => store().deleteScenario('s1')],
    ['a new objective', 'objectives', 'create', () => store().addObjective(objective)],
    ['an objective edit', 'objectives', 'update', () => store().updateObjective(demo.objectives[0]!.id, (draft) => { draft.title = 'Renamed'; })],
    ['an objective delete', 'objectives', 'delete', () => store().deleteObjective(demo.objectives[0]!.id)],
    ['a gate review edit', 'gateReviews', 'update', () => store().updateGateReview(demo.gateReviews[0]!.id, { minutesSummary: 'New minutes' })],
    ['a new post-launch review', 'postLaunchReviews', 'create', () => store().addPostLaunchReview(newPostLaunch)],
    ['a post-launch review edit', 'postLaunchReviews', 'update', () => store().updatePostLaunchReview('plr1', { metFinancialObjectives: false })],
    ['a post-launch review delete', 'postLaunchReviews', 'delete', () => store().deletePostLaunchReview('plr1')],
    ['a scorecard rater', 'scorecards', 'update', () => store().saveScorecardRater(projectId, kind, gateNumber, rater)],
    ['a new project', 'projects', 'create', () => store().addPrismProject({ ...demo.projects[0]!, id: 'new-project' })],
  ])('%s: the store shows what is stored again, and one message says so', async (_name, list, method, act) => {
    const [before, projects] = [inStore(list), inStore('projects')];
    setDAL(dalWith(list, { [method]: refuse(500) }));

    const saved = await act();
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalled());

    const byId = (records: { id: string }[]) => records.toSorted((a, b) => a.id.localeCompare(b.id));
    expect(byId(inStore(list))).toEqual(byId(before));
    expect(inStore('projects')).toEqual(projects);
    expect(toast.error).toHaveBeenCalledTimes(1);
    if (typeof saved === 'boolean') expect(saved).toBe(false);
  });

  it('settings: the stored ones come back', async () => {
    const settings = store().portfolioSettings;
    setDAL(dalWith('portfolio', { upsert: refuse(500) }));

    expect(await store().setPortfolioRevenue(77)).toBe(false);

    expect(store().portfolioSettings).toEqual(settings);
    expect(store().prismPortfolio?.settings).toEqual(settings);
    expect(toast.error).toHaveBeenCalledWith('The portfolio settings could not be saved, so the change was undone.');
  });

  it('writes waiting behind a refused one go with it: they were made on top of it', async () => {
    const update = vi.fn().mockRejectedValueOnce(new DalHttpError('DAL API error 500', 500)).mockResolvedValue(undefined);
    setDAL(dalWith('scenarios', { update }));

    const saves = await Promise.all([store().updateScenario('s1', { name: 'One' }), store().updateScenario('s1', { name: 'Two' })]);

    expect(saves).toEqual([false, false]);
    expect(update).toHaveBeenCalledTimes(1);
    expect(store().scenarios).toEqual([scenario]);
    expect(toast.error).toHaveBeenCalledTimes(1);
  });
});

describe('a record another tab changed or deleted', () => {
  const store = () => useStore.getState();
  const otherTab = (kind: ListKind, records: unknown[]) => window.localStorage.setItem(STORAGE_KEYS[kind], JSON.stringify(records));

  it("a scenario changed elsewhere: this tab's save is refused, and theirs is shown and kept", async () => {
    const theirs = { ...scenario, name: 'Theirs', updatedAt: '2026-12-02T00:00:00.000Z' };
    otherTab('scenarios', [theirs]);

    expect(await store().updateScenario('s1', { name: 'Mine' })).toBe(false);

    expect(store().scenarios).toEqual([theirs]);
    expect(inStorage(STORAGE_KEYS.scenarios)).toEqual([theirs]);
    expect(toast.error).toHaveBeenCalledWith('Someone else changed “Theirs”, so your change was not saved. Their version is shown.');
  });

  it('settings changed elsewhere survive a save from this tab', async () => {
    const theirs = { ...demo.portfolio, settings: { ...demo.portfolio.settings, portfolioRevenue: 50_000_000 }, updatedAt: '2026-12-20T00:00:00.000Z' };
    window.localStorage.setItem(STORAGE_KEYS.portfolio, JSON.stringify(theirs));

    expect(await store().updateDiscountRate(0.2)).toBe(false);

    expect(store().portfolioSettings).toMatchObject({ portfolioRevenue: 50_000_000 });
    expect(store().portfolioSettings.defaultDiscountRate).not.toBe(0.2);
    expect(toast.error).toHaveBeenCalledWith(
      'Someone else changed the portfolio settings, so your change was not saved. Their version is shown.',
    );
  });

  it('settings changed elsewhere with another Ps model: every Ps on screen follows it', async () => {
    const psModel = { type: 'linear' as const, linear: { slope: 1.2255, intercept: -22.56 } };
    const theirs = { ...demo.portfolio, settings: { ...demo.portfolio.settings, psModel }, updatedAt: '2026-12-20T00:00:00.000Z' };
    window.localStorage.setItem(STORAGE_KEYS.portfolio, JSON.stringify(theirs));

    expect(await store().updateDiscountRate(0.2)).toBe(false);

    const models = store().prismProjects.flatMap((p) => p.prismEvaluations.map((e) => e.calculations.psModel));
    expect(new Set(models)).toEqual(new Set(['linear']));
  });

  it('a deleted project: the edit says it was deleted, and it leaves the screen', async () => {
    const [first, ...rest] = demo.projects;
    otherTab('projects', rest);

    store().updatePrismProject(first!.id, { name: 'Renamed' });
    expect(await flushQueuedPrismProjectWrites()).toBe(false);

    expect(store().prismProjects.map((p) => p.id)).toEqual(rest.map((p) => p.id));
    expect(toast.error).toHaveBeenCalledWith(`“${first!.name}” was deleted, so your change was not saved.`);
  });

  it('a reload waits for a save on its way, so it cannot bring back the copy from before it', async () => {
    let answer = () => {};
    const update = vi.fn(async (id: string, record: Scenario) => {
      await new Promise<void>((resolve) => { answer = resolve; });
      await localStorageDAL.scenarios.update(id, record);
    });
    setDAL(dalWith('scenarios', { update }));
    const saving = store().updateScenario('s1', { name: 'Renamed' });

    const reloading = reloadSharedData(['scenarios']);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(store().scenarios[0]?.name).toBe('Renamed');
    answer();
    await Promise.all([saving, reloading]);

    expect(store().scenarios[0]?.name).toBe('Renamed');
  });

  it('reloading what another tab changed saves an edit of this tab first', async () => {
    const [first, second, ...rest] = demo.projects;
    otherTab('projects', [first, { ...second!, name: 'Theirs', updatedAt: '2026-12-20T00:00:00.000Z' }, ...rest]);
    store().updatePrismProject(first!.id, { name: 'Mine' });

    await reloadSharedData(['projects']);

    expect(store().prismProjects.slice(0, 2).map((p) => p.name)).toEqual(['Mine', 'Theirs']);
    expect((inStorage(STORAGE_KEYS.projects) as { name: string }[]).slice(0, 2).map((p) => p.name)).toEqual(['Mine', 'Theirs']);
    expect(toast.error).not.toHaveBeenCalled();
  });
});

describe('scenario changes reach storage', () => {
  it('an edit', async () => {
    await useStore.getState().updateScenario('s1', { name: 'Renamed' });
    expect(inStorage(STORAGE_KEYS.scenarios)).toMatchObject([{ id: 's1', name: 'Renamed' }]);
  });

  it('a delete', async () => {
    await useStore.getState().deleteScenario('s1');
    expect(inStorage(STORAGE_KEYS.scenarios)).toEqual([]);
  });

  it('a new one, and it says so', async () => {
    const onSettled = vi.fn();
    const created = useStore.getState().createScenario('New', [], onSettled);
    await vi.waitFor(() => expect(onSettled).toHaveBeenCalledExactlyOnceWith(true));
    expect(inStorage(STORAGE_KEYS.scenarios)).toMatchObject([{ id: 's1' }, { id: created.id }]);
  });
});
