import { toast } from 'sonner';
import { createDAL } from '@/composition/data/dal-factory';
import { DalHttpError } from '@/composition/data/dal-http-error';
import { moveLegacyOkrs } from '@/composition/data/move-legacy-okrs';
import { MIGRATION_DONE_SETTING } from '@/composition/data/setting-keys';
import { CORE_DATA } from '@/composition/data/shared-data';
import { seedFirstVisit } from '@/composition/demo/seed';
import { useStore } from '@/composition/store';
import { setDAL } from '@/composition/store/dal-provider';
import { rederivePrism } from '@/composition/store/rederive-prism';
import { reloadSharedData } from '@/composition/store/reload-shared-data';
import { getUserRole } from '@/platform/auth/permissions';
import { signInUrlForHere } from '@/platform/auth/sign-in-url';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { STORAGE_KEYS } from '@/platform/storage/client-storage';

/**
 * Installs the DAL and loads what every page needs. Whatever fails ends up in the store's
 * `loadFailures`, never as an empty portfolio; Try again runs it again, since every step looks
 * first at what is already done.
 */
export async function loadApp(): Promise<void> {
  try {
    const dal = createDAL();
    setDAL(dal);

    // Migration check: localStorage → DB on first DB-mode boot
    if (isAuthEnabled() && !(await dal.settings.get(MIGRATION_DONE_SETTING))) {
      if (localStorage.getItem(STORAGE_KEYS.projects)) {
        const { migrateLocalStorageToDb } = await import('@/composition/data/migrate-localstorage');
        const { migrated, failed } = await migrateLocalStorageToDb(dal);
        if (migrated > 0) {
          toast.success(`Migrated ${migrated} records to database`);
        }
        if (failed > 0) {
          toast.error(`${failed} records could not be copied to the database. They stay in this browser; reload to try again.`);
        }
      } else {
        await dal.settings.set(MIGRATION_DONE_SETTING, true);
      }
    }

    const state = useStore.getState();
    state.loadUiSettings();

    // Settings are read from the portfolio record, which a first visit seeds, so they load after it.
    // OKRs older settings kept move into objective records first, so neither loads them twice.
    // DB mode too: migration 0012 moved only the OKRs in the database when it ran, and the
    // browser-to-database copy can upload a record that still holds them.
    await seedFirstVisit();
    const okrsMoved = await moveLegacyOkrs(dal, new Date().toISOString()).then(
      () => true,
      (error: unknown) => {
        console.error('[load-app] Could not move the portfolio OKRs into objectives.', error);
        return false;
      },
    );
    await Promise.all([state.loadPrismData(), state.loadObjectives(), state.loadScorecards()]);
    rederivePrism();
    // When the portfolio itself could not be read, the page says that.
    if (!okrsMoved && useStore.getState().loadFailures.length === 0) {
      toast.error('Could not move the OKRs into objectives. Reload to try again.');
    }

    // The pages show a control only to a role the API lets use it (D-02). Loaded here, not on
    // every page: the auth client stays out of localStorage mode's bundle.
    if (isAuthEnabled()) {
      const { authClient } = await import('@/platform/auth/auth-client');
      const { data } = await authClient.getSession();
      useStore.setState({ viewerRole: data?.user ? getUserRole(data.user) : null });
    }

    useStore.setState({ isHydrated: true });

    // This browser's copy may be cleared under an open page, which then holds the only one: hold it
    // all. In DB mode each screen loads what it shows.
    if (!isAuthEnabled()) {
      await Promise.all([state.loadGateReviews(), state.loadScenarios(), state.loadPostLaunchReviews()]);
    }
  } catch (error) {
    // Signed out since the page was served (D-06): sign in again, on a fresh page, rather than
    // keep whatever this tab's store holds.
    if (error instanceof DalHttpError && error.status === 401) {
      window.location.replace(signInUrlForHere());
      return;
    }
    console.error('Failed to load the app data:', error);
    useStore.setState({ isHydrated: true, loadFailures: CORE_DATA });
  }
}

/** Reads again whatever failed to load: from the start when every page needs it, else those lists alone. */
export async function retryFailedLoads(): Promise<void> {
  const failed = useStore.getState().loadFailures;
  if (failed.some((kind) => CORE_DATA.includes(kind))) await loadApp();
  await reloadSharedData(failed.filter((kind) => !CORE_DATA.includes(kind)));
}
