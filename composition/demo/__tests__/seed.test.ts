import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { localStorageDAL } from '@/composition/data/dal-client';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';

import { DEMO_SETS } from '../demo-sets';
import { DEMO_SEEDED_SETTING } from '@/composition/data/setting-keys';
import { seedFirstVisit } from '../seed';

function stored(key: string): unknown {
  return JSON.parse(window.localStorage.getItem(key) ?? 'null');
}

function storedIds(key: string): string[] {
  return (stored(key) as { id: string }[]).map((record) => record.id);
}

describe('seedFirstVisit', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetDALForTests();
    setDAL(localStorageDAL);
  });

  afterEach(() => {
    resetDALForTests();
    vi.unstubAllEnvs();
  });

  it('stores the first demo set on a first visit, and records the visit', async () => {
    await seedFirstVisit();

    const [demo] = DEMO_SETS;
    expect(storedIds('prismos-prism-projects')).toEqual(demo.projects.map((p) => p.id));
    expect(storedIds('prismos-prism-ideas')).toEqual(demo.ideas.map((i) => i.id));
    expect(stored('prismos-prism-portfolio')).toMatchObject({ id: demo.portfolio.id, name: demo.portfolio.name });
    expect(await localStorageDAL.settings.get(DEMO_SEEDED_SETTING)).toBe(true);
  });

  it('does not seed again after the portfolio is cleared', async () => {
    await seedFirstVisit();
    window.localStorage.setItem('prismos-prism-projects', '[]');

    await seedFirstVisit();

    expect(stored('prismos-prism-projects')).toEqual([]);
  });

  it('keeps the projects of a visitor who has no seeded flag yet', async () => {
    window.localStorage.setItem('prismos-prism-projects', JSON.stringify([makeProject()]));

    await seedFirstVisit();

    expect(storedIds('prismos-prism-projects')).toEqual(['proj-1']);
    expect(await localStorageDAL.settings.get(DEMO_SEEDED_SETTING)).toBe(true);
  });

  it('keeps the ideas or portfolio of a visitor who has no projects and no seeded flag yet', async () => {
    const [demo] = DEMO_SETS;
    await localStorageDAL.ideas.create(demo.ideas[0]!);
    await seedFirstVisit();
    expect(storedIds('prismos-prism-ideas')).toEqual([demo.ideas[0]!.id]);
    expect(window.localStorage.getItem('prismos-prism-projects')).toBeNull();

    window.localStorage.clear();
    await localStorageDAL.portfolio.upsert({ ...demo.portfolio, name: 'Mine' });
    await seedFirstVisit();
    expect(stored('prismos-prism-portfolio')).toMatchObject({ name: 'Mine' });
    expect(window.localStorage.getItem('prismos-prism-projects')).toBeNull();
  });

  it('never seeds a DB-mode database, nor reads the flag its settings route refuses', async () => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    const refuse = vi.fn(() => Promise.reject(new Error('DAL API error 403')));
    setDAL({ ...localStorageDAL, settings: { ...localStorageDAL.settings, get: refuse, set: refuse } });

    await seedFirstVisit();

    expect(refuse).not.toHaveBeenCalled();
    expect(window.localStorage.getItem('prismos-prism-projects')).toBeNull();
  });
});
