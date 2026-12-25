import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import { localStorageDAL } from '@/composition/data/dal-client';
import { DalHttpError } from '@/composition/data/dal-http-error';
import * as migration from '@/composition/data/migrate-localstorage';
import { useStore } from '@/composition/store';
import { DEMO_PORTFOLIO } from '@/composition/demo/demo-portfolio';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';

const dal = vi.hoisted(() => ({ current: null as unknown }));
const session = vi.hoisted(() => ({ role: 'viewer' as string | null }));

vi.mock('@/platform/runtime/auth-flag', () => ({ isAuthEnabled: () => true }));
vi.mock('@/composition/data/dal-factory', () => ({ createDAL: () => dal.current }));
vi.mock('@/platform/auth/auth-client', () => ({
  authClient: { getSession: async () => ({ data: session.role ? { user: { id: 'u1', name: 'Vic Viewer', role: session.role } } : null }) },
}));

import { LoadErrorBanner } from '@/composition/data/ui/LoadErrorBanner';
import { HydrationGate } from '../HydrationGate';
import { StoreProvider } from '../StoreProvider';

describe('StoreProvider in DB mode', () => {
  const location = Object.getOwnPropertyDescriptor(window, 'location');

  beforeEach(() => {
    useStore.setState({ isHydrated: false, viewerRole: null, viewer: null, loadFailures: [], prismProjects: [] });
  });

  afterEach(() => {
    if (location) Object.defineProperty(window, 'location', location);
    vi.restoreAllMocks();
  });

  // A page loaded after sign-out toasted "Starting fresh" and kept the previous user's store.
  it('sends a signed-out visitor to sign in instead of starting fresh', async () => {
    dal.current = {
      settings: { get: vi.fn().mockRejectedValue(new DalHttpError('DAL API error 401', 401)) },
    };
    const replace = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { replace, pathname: '/pipeline', origin: 'http://localhost' },
    });
    const toastError = vi.spyOn(toast, 'error');
    vi.spyOn(console, 'error').mockImplementation(() => {});

    render(<StoreProvider>{null}</StoreProvider>);

    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(String(replace.mock.calls[0]?.[0])).toBe('http://localhost/sign-in?callbackUrl=%2Fpipeline');
    expect(toastError).not.toHaveBeenCalled();
    expect(useStore.getState().isHydrated).toBe(false);
  });

  describe('when a read fails', () => {
    const page = (
      <StoreProvider>
        <LoadErrorBanner />
        <HydrationGate>
          <p>No projects yet.</p>
        </HydrationGate>
      </StoreProvider>
    );
    const failing = () => vi.fn().mockRejectedValue(new DalHttpError('DAL API error 500', 500));

    beforeEach(() => {
      window.localStorage.clear();
      window.localStorage.setItem('prismos-app-settings', JSON.stringify({ 'prismos-demo-seeded': true, 'prismos-migration-done': true }));
      window.localStorage.setItem('prismos-prism-portfolio', JSON.stringify(DEMO_PORTFOLIO));
      vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    it('says what did not load instead of showing the page empty, and Try again brings it back', async () => {
      const toastError = vi.spyOn(toast, 'error');
      dal.current = {
        ...localStorageDAL,
        projects: { ...localStorageDAL.projects, list: failing() },
        portfolio: { ...localStorageDAL.portfolio, get: failing() },
      };
      render(page);

      expect(await screen.findByRole('alert')).toHaveTextContent('Projects and portfolio details could not be loaded.');
      expect(screen.queryByText('No projects yet.')).not.toBeInTheDocument();
      // The banner says it all: no toast about the OKRs, which only failed for the same reason.
      expect(toastError).not.toHaveBeenCalled();

      dal.current = localStorageDAL;
      await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

      expect(await screen.findByText('No projects yet.')).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(useStore.getState().prismPortfolio?.id).toBe(DEMO_PORTFOLIO.id);
    });

    it('does the same when the load never got as far as the lists', async () => {
      dal.current = { ...localStorageDAL, settings: { ...localStorageDAL.settings, get: failing() } };
      render(page);

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Projects, ideas, portfolio details, objectives and scorecards could not be loaded.',
      );
      expect(screen.queryByText('No projects yet.')).not.toBeInTheDocument();

      dal.current = localStorageDAL;
      await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
      expect(await screen.findByText('No projects yet.')).toBeInTheDocument();
    });

    it('a list only some screens show: the page stays, under the message', async () => {
      dal.current = { ...localStorageDAL, gateReviews: { ...localStorageDAL.gateReviews, list: failing() } };
      render(page);
      await screen.findByText('No projects yet.');

      await useStore.getState().loadGateReviews();

      expect(await screen.findByRole('alert')).toHaveTextContent('Gate reviews could not be loaded.');
      expect(screen.getByText('No projects yet.')).toBeInTheDocument();
    });
  });

  // A page left open never heard of a colleague's change, and showed it only when a save was refused.
  it('reads the data again when someone comes back to a page older than half a minute, once the server answers', async () => {
    window.localStorage.clear();
    window.localStorage.setItem('prismos-app-settings', JSON.stringify({ 'prismos-demo-seeded': true, 'prismos-migration-done': true }));
    dal.current = localStorageDAL;
    const health = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', health);
    onTestFinished(() => void vi.unstubAllGlobals());
    render(<StoreProvider>{null}</StoreProvider>);
    await waitFor(() => expect(useStore.getState().isHydrated).toBe(true));
    await localStorageDAL.projects.create(makeProject({ id: 'theirs', name: 'Added by a colleague' }));
    const shown = () => useStore.getState().prismProjects.map(({ id }) => id);
    const start = Date.now();
    const now = vi.spyOn(Date, 'now');
    const comeBack = async (after: number) => {
      now.mockReturnValue(start + after);
      window.dispatchEvent(new Event('focus'));
      await new Promise((resolve) => setTimeout(resolve, 20));
    };

    await comeBack(5_000);
    expect(health).not.toHaveBeenCalled();
    await comeBack(40_000);
    expect([shown(), useStore.getState().loadFailures]).toEqual([[], []]);
    await comeBack(41_000);
    await waitFor(() => expect(shown()).toEqual(['theirs']));
    await comeBack(45_000);
    expect(health).toHaveBeenCalledTimes(2);
  });

  // Migration 0012 moved only the OKRs already in the database; the browser-to-database copy can
  // upload a portfolio record that still holds them (review, 2026-12-16).
  it('moves OKRs a portfolio record still holds into objectives', async () => {
    window.localStorage.setItem('prismos-app-settings', JSON.stringify({ 'prismos-demo-seeded': true, 'prismos-migration-done': true }));
    const okrs = [{ id: 'okr-speed', objective: 'Qualify faster', keyResults: ['A result'] }];
    window.localStorage.setItem('prismos-prism-portfolio', JSON.stringify({ ...DEMO_PORTFOLIO, settings: { ...DEMO_PORTFOLIO.settings, okrs } }));
    dal.current = localStorageDAL;
    session.role = 'director';

    render(<StoreProvider>{null}</StoreProvider>);

    await waitFor(() => expect(useStore.getState().isHydrated).toBe(true));
    expect(useStore.getState().objectives.map((o) => o.id)).toEqual(['okr-speed']);
    expect(useStore.getState().portfolioSettings).not.toHaveProperty('okrs');
  });

  // The server takes a shared setting from a director alone, so another role's first visit must not try.
  it.each([
    ['viewer', []],
    ['evaluator', []],
    ['director', [['prismos-migration-done', true]]],
  ])('copies the browser data, and marks it copied, for a director only: %s', async (role, written) => {
    window.localStorage.clear();
    window.localStorage.setItem('prismos-app-settings', JSON.stringify({ 'prismos-demo-seeded': true }));
    const set = vi.fn(async () => undefined);
    dal.current = { ...localStorageDAL, settings: { ...localStorageDAL.settings, get: async () => null, set } };
    session.role = role;
    const toastError = vi.spyOn(toast, 'error');

    render(<StoreProvider>{null}</StoreProvider>);

    await waitFor(() => expect(useStore.getState().isHydrated).toBe(true));
    expect(set.mock.calls).toEqual(written);
    expect(toastError).not.toHaveBeenCalled();
  });

  // It said "reload to try again", and each reload undid what the team had done since.
  it("says once what the copy of this browser's data left behind", async () => {
    window.localStorage.clear();
    window.localStorage.setItem('prismos-app-settings', JSON.stringify({ 'prismos-demo-seeded': true }));
    window.localStorage.setItem('prismos-prism-projects', JSON.stringify([]));
    vi.spyOn(migration, 'migrateLocalStorageToDb').mockResolvedValue({ migrated: 24, failed: 1, orphans: 2 });
    dal.current = { ...localStorageDAL, settings: { ...localStorageDAL.settings, get: async () => null } };
    session.role = 'director';
    const [success, error] = [vi.spyOn(toast, 'success'), vi.spyOn(toast, 'error')];

    render(<StoreProvider>{null}</StoreProvider>);

    await waitFor(() => expect(useStore.getState().isHydrated).toBe(true));
    expect(success).toHaveBeenCalledExactlyOnceWith('24 records copied from this browser to the database');
    expect(error).toHaveBeenCalledExactlyOnceWith('The database refused 1 record. It stays in this browser only.', expect.objectContaining({ duration: Infinity }));
  });

  // Read-only roles saw every edit control; the pages read the role from the store.
  it('loads the signed-in member with the data, before the pages show', async () => {
    window.localStorage.setItem('prismos-app-settings', JSON.stringify({ 'prismos-demo-seeded': true, 'prismos-migration-done': true }));
    dal.current = localStorageDAL;
    session.role = 'viewer';

    render(<StoreProvider>{null}</StoreProvider>);

    await waitFor(() => expect(useStore.getState().isHydrated).toBe(true));
    expect(useStore.getState()).toMatchObject({ viewerRole: 'viewer', viewer: { id: 'u1', name: 'Vic Viewer' } });
  });
});
