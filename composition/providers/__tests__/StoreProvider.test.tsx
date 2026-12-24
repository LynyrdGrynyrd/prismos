import { act, render, screen, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getStorageCleared, resetStorageFailuresForTests } from '@/composition/data/dal-client';
import { useStore } from '@/composition/store';
import { resetDALForTests } from '@/composition/store/dal-provider';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { DEMO_PORTFOLIO } from '@/composition/demo/demo-portfolio';

import { retryFailedLoads } from '../load-app';
import { StoreProvider } from '../StoreProvider';

// The demo data is about 100 KB of modules; a returning visitor must not load it.
vi.mock('@/composition/demo/materials-set', () => {
  throw new Error('the demo data was loaded');
});

describe('StoreProvider', () => {
  beforeEach(() => {
    resetStorageFailuresForTests();
    window.localStorage.clear();
    resetDALForTests();
    useStore.setState({ isHydrated: false, loadFailures: [], prismProjects: [], objectives: [] });
  });

  it('hydrates a returning visitor without loading the demo data', async () => {
    window.localStorage.setItem('prismos-app-settings', JSON.stringify({ 'prismos-demo-seeded': true }));
    window.localStorage.setItem('prismos-prism-projects', JSON.stringify([makeProject()]));
    const error = vi.spyOn(console, 'error');

    render(
      <StoreProvider>
        <p>Loaded</p>
      </StoreProvider>,
    );

    await waitFor(() => expect(useStore.getState().isHydrated).toBe(true));
    expect(screen.getByText('Loaded')).toBeInTheDocument();
    expect(useStore.getState().prismProjects.map((p) => p.id)).toEqual(['proj-1']);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it('re-derives stored PRISM results before the pages show them', async () => {
    window.localStorage.setItem('prismos-app-settings', JSON.stringify({ 'prismos-demo-seeded': true }));
    const stalePartial = {
      id: 'eval-1',
      projectId: 'proj-1',
      name: 'Initial Evaluation',
      mode: 'individual',
      raters: [{ id: 'r1', name: 'Primary Rater', type: 'human' }],
      raterScores: [{ raterId: 'r1', criterionScores: [{ criterionId: 'PA', subFactorScores: [{ subFactorId: 'PA1', score: 9 }] }] }],
      // Stored before the 7-of-7 rule, without scoredCriteria.
      calculations: { mainScores: { PA: 3.6 }, totalScore: 10.08, ps: 11.05, psModel: 'lookup' },
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    window.localStorage.setItem('prismos-prism-projects', JSON.stringify([{ ...makeProject(), prismEvaluations: [stalePartial] }]));

    render(<StoreProvider>{null}</StoreProvider>);

    await waitFor(() => expect(useStore.getState().isHydrated).toBe(true));
    expect(useStore.getState().prismProjects[0]?.prismEvaluations[0]?.calculations).toMatchObject({
      scoredCriteria: 0,
      totalScore: null,
      ps: null,
    });
  });

  it("moves a returning visitor's settings OKRs into objectives, once (S-04)", async () => {
    window.localStorage.setItem('prismos-app-settings', JSON.stringify({ 'prismos-demo-seeded': true }));
    const okrs = ['circular', 'electrify', 'healthcare', 'speed'].map((id) => ({ id: `okr-${id}`, objective: `Objective ${id}`, keyResults: ['A result'] }));
    window.localStorage.setItem(
      'prismos-prism-portfolio',
      JSON.stringify({ ...DEMO_PORTFOLIO, settings: { ...DEMO_PORTFOLIO.settings, okrs } }),
    );

    const first = render(<StoreProvider>{null}</StoreProvider>);
    await waitFor(() => expect(useStore.getState().isHydrated).toBe(true));
    expect(useStore.getState().objectives.map((o) => o.id)).toEqual(okrs.map((okr) => okr.id));
    expect(useStore.getState().portfolioSettings).not.toHaveProperty('okrs');
    first.unmount();

    useStore.setState({ isHydrated: false, objectives: [] });
    render(<StoreProvider>{null}</StoreProvider>);
    await waitFor(() => expect(useStore.getState().isHydrated).toBe(true));
    expect(useStore.getState().objectives).toHaveLength(4);
  });

  describe('with another tab open', () => {
    const PROJECTS = 'prismos-prism-projects';
    /** What a write in another tab does here: the new value, and the event. */
    function otherTabWrites(key: string, records: unknown[]): void {
      window.localStorage.setItem(key, JSON.stringify(records));
      window.dispatchEvent(new StorageEvent('storage', { key, storageArea: window.localStorage }));
    }

    beforeEach(async () => {
      window.localStorage.setItem('prismos-app-settings', JSON.stringify({ 'prismos-demo-seeded': true }));
      window.localStorage.setItem(PROJECTS, JSON.stringify([makeProject()]));
      render(<StoreProvider>{null}</StoreProvider>);
      await waitFor(() => expect(useStore.getState().isHydrated).toBe(true));
    });

    it('shows what the other tab saved', async () => {
      otherTabWrites(PROJECTS, [{ ...makeProject(), name: 'Renamed there', updatedAt: '2026-12-20T00:00:00.000Z' }]);

      await waitFor(() => expect(useStore.getState().prismProjects[0]?.name).toBe('Renamed there'));
    });

    it('holds every list, and keeps them when the saved data is cleared', async () => {
      await waitFor(() => expect(useStore.getState().isScenariosHydrated).toBe(true));
      expect(useStore.getState()).toMatchObject({ isGateReviewsHydrated: true, isPostLaunchReviewsHydrated: true });

      window.localStorage.clear();
      window.dispatchEvent(new StorageEvent('storage', { key: null, storageArea: window.localStorage }));

      await waitFor(() => expect(getStorageCleared()).toBe(true));
      expect(useStore.getState().prismProjects).toHaveLength(1);
    });
  });

  it('watches the other tabs once Try again has loaded what failed at first', async () => {
    window.localStorage.setItem('prismos-app-settings', JSON.stringify({ 'prismos-demo-seeded': true }));
    window.localStorage.setItem('prismos-prism-projects', JSON.stringify([makeProject()]));
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const getItem = Storage.prototype.getItem;
    const blocked = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key) {
      if (key === 'prismos-prism-projects') throw new DOMException('Blocked.', 'SecurityError');
      return getItem.call(this, key);
    });
    render(<StoreProvider>{null}</StoreProvider>);
    await waitFor(() => expect(useStore.getState()).toMatchObject({ isHydrated: true, isScenariosHydrated: true }));
    expect(useStore.getState().loadFailures).not.toEqual([]);

    blocked.mockRestore();
    await act(() => retryFailedLoads());
    expect(useStore.getState().loadFailures).toEqual([]);

    const theirs = { ...makeProject(), name: 'Renamed there', updatedAt: '2026-12-20T00:00:00.000Z' };
    window.localStorage.setItem('prismos-prism-projects', JSON.stringify([theirs]));
    window.dispatchEvent(new StorageEvent('storage', { key: 'prismos-prism-projects', storageArea: window.localStorage }));
    await waitFor(() => expect(useStore.getState().prismProjects[0]?.name).toBe('Renamed there'));

    window.localStorage.clear();
    window.dispatchEvent(new StorageEvent('storage', { key: null, storageArea: window.localStorage }));
    await waitFor(() => expect(getStorageCleared()).toBe(true));
    error.mockRestore();
  });

  it('says so when the OKRs could not move, and keeps them in the settings for the next load', async () => {
    window.localStorage.setItem('prismos-app-settings', JSON.stringify({ 'prismos-demo-seeded': true }));
    const okrs = [{ id: 'okr-speed', objective: 'Qualify faster', keyResults: [] }];
    window.localStorage.setItem(
      'prismos-prism-portfolio',
      JSON.stringify({ ...DEMO_PORTFOLIO, settings: { ...DEMO_PORTFOLIO.settings, okrs } }),
    );
    const setItem = Storage.prototype.setItem;
    const quota = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === 'prismos-objectives') throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      setItem.call(this, key, value);
    });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const toastError = vi.spyOn(toast, 'error');

    render(<StoreProvider>{null}</StoreProvider>);

    await waitFor(() => expect(useStore.getState().isHydrated).toBe(true));
    expect(toastError).toHaveBeenCalledWith('Could not move the OKRs into objectives. Reload to try again.');
    expect(JSON.parse(window.localStorage.getItem('prismos-prism-portfolio') ?? '{}').settings.okrs).toEqual(okrs);
    quota.mockRestore();
    error.mockRestore();
    toastError.mockRestore();
  });
});
