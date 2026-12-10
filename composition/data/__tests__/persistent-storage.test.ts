import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DEMO_SETS } from '@/composition/demo/demo-sets';

const [materials] = DEMO_SETS;

describe('persistent storage request', () => {
  const persist = vi.fn(async () => true);

  beforeEach(() => {
    vi.resetModules();
    window.localStorage.clear();
    persist.mockClear();
    Object.defineProperty(navigator, 'storage', { configurable: true, value: { persist } });
  });

  it('asks the browser to keep storage once, after the first write', async () => {
    const { localStorageDAL } = await import('../dal-client');

    await localStorageDAL.projects.list();
    expect(persist).not.toHaveBeenCalled();

    await localStorageDAL.portfolio.upsert(materials.portfolio);
    for (const idea of materials.ideas) await localStorageDAL.ideas.create(idea);

    expect(persist).toHaveBeenCalledOnce();
  });

  it('still saves where the browser has no storage manager', async () => {
    Object.defineProperty(navigator, 'storage', { configurable: true, value: undefined });
    const { localStorageDAL } = await import('../dal-client');

    await localStorageDAL.portfolio.upsert(materials.portfolio);

    expect((await localStorageDAL.portfolio.get())?.id).toBe(materials.portfolio.id);
  });
});
