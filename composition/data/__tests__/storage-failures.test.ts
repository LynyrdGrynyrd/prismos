import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DEMO_SETS } from '@/composition/demo/demo-sets';

import {
  getStorageFailures,
  localStorageDAL,
  resetStorageFailuresForTests,
  resetStoredData,
  subscribeStorageFailures,
} from '../dal-client';

const [materials] = DEMO_SETS;
const [projectA, projectB] = materials.projects;
if (!projectA || !projectB) throw new Error('storage-failure tests need two demo projects');

const PROJECTS_KEY = 'prismos-prism-projects';
const GATE_REVIEWS_KEY = 'prismos-gate-reviews';

describe('localStorage DAL read failures', () => {
  beforeEach(() => {
    resetStorageFailuresForTests();
    window.localStorage.clear();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('records a key that is not JSON and never writes over it', async () => {
    window.localStorage.setItem(PROJECTS_KEY, '{not json');

    expect(await localStorageDAL.projects.list()).toEqual([]);
    expect(getStorageFailures()).toEqual([{ key: PROJECTS_KEY, raw: '{not json', unread: null, kept: 0 }]);

    await expect(localStorageDAL.projects.create(projectA)).rejects.toThrow(/could not be read/);
    expect(window.localStorage.getItem(PROJECTS_KEY)).toBe('{not json');
  });

  it('keeps the readable records on reset and unblocks the key', async () => {
    const raw = JSON.stringify([projectA, { ...projectB, stage: 'not-a-stage' }]);
    window.localStorage.setItem(PROJECTS_KEY, raw);

    expect((await localStorageDAL.projects.list()).map((p) => p.id)).toEqual([projectA.id]);
    expect(getStorageFailures()).toEqual([{ key: PROJECTS_KEY, raw, unread: 1, kept: 1 }]);
    await expect(localStorageDAL.projects.update(projectA.id, projectA)).rejects.toThrow();
    expect(window.localStorage.getItem(PROJECTS_KEY)).toBe(raw);

    resetStoredData(PROJECTS_KEY);

    expect(getStorageFailures()).toEqual([]);
    await localStorageDAL.projects.create(projectB);
    expect((await localStorageDAL.projects.list()).map((p) => p.id)).toEqual([projectA.id, projectB.id]);
  });

  it('writes nothing when a project delete would cascade into a blocked key', async () => {
    window.localStorage.setItem(PROJECTS_KEY, JSON.stringify([projectA]));
    window.localStorage.setItem(GATE_REVIEWS_KEY, '[{"id":');

    await expect(localStorageDAL.projects.delete(projectA.id)).rejects.toThrow(/could not be read/);

    expect(JSON.parse(window.localStorage.getItem(PROJECTS_KEY) ?? '[]')).toHaveLength(1);
    expect(window.localStorage.getItem(GATE_REVIEWS_KEY)).toBe('[{"id":');
  });

  it('tells subscribers when a key fails and when it is reset', async () => {
    const listener = vi.fn();
    const unsubscribe = subscribeStorageFailures(listener);
    window.localStorage.setItem(GATE_REVIEWS_KEY, 'null-ish');

    await localStorageDAL.gateReviews.list();
    await localStorageDAL.gateReviews.list();
    expect(listener).toHaveBeenCalledTimes(1);

    resetStoredData(GATE_REVIEWS_KEY);
    expect(listener).toHaveBeenCalledTimes(2);
    expect(window.localStorage.getItem(GATE_REVIEWS_KEY)).toBe('[]');
    unsubscribe();
  });

  it('a key another tab has repaired since reads again, and Reset does not put the old copy over it', async () => {
    window.localStorage.setItem(PROJECTS_KEY, JSON.stringify([projectA, { id: 'half' }]));
    await localStorageDAL.projects.list();
    const repaired = JSON.stringify([projectA, projectB]);
    window.localStorage.setItem(PROJECTS_KEY, repaired);

    resetStoredData(PROJECTS_KEY);
    expect(window.localStorage.getItem(PROJECTS_KEY)).toBe(repaired);

    window.localStorage.setItem(PROJECTS_KEY, '{not json');
    await localStorageDAL.projects.list();
    window.localStorage.setItem(PROJECTS_KEY, repaired);
    expect(await localStorageDAL.projects.list()).toHaveLength(2);
    expect(getStorageFailures()).toEqual([]);
  });

  it('removes an unreadable portfolio on reset', async () => {
    window.localStorage.setItem('prismos-prism-portfolio', '{"id":42}');

    expect(await localStorageDAL.portfolio.get()).toBeNull();
    await expect(localStorageDAL.portfolio.upsert(materials.portfolio)).rejects.toThrow();

    resetStoredData('prismos-prism-portfolio');
    expect(window.localStorage.getItem('prismos-prism-portfolio')).toBeNull();
    await localStorageDAL.portfolio.upsert(materials.portfolio);
    expect((await localStorageDAL.portfolio.get())?.id).toBe(materials.portfolio.id);
  });
});
