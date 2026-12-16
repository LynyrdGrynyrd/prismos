'use client';

import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import { createDAL } from '@/composition/data/dal-factory';
import { setDAL } from '@/composition/store/dal-provider';
import { rederivePrism } from '@/composition/store/rederive-prism';
import { seedFirstVisit } from '@/composition/demo/seed';
import { moveLegacyOkrs } from '@/composition/data/move-legacy-okrs';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { getUserRole } from '@/platform/auth/permissions';
import { STORAGE_KEYS } from '@/platform/storage/client-storage';
import { MIGRATION_DONE_SETTING } from '@/composition/data/setting-keys';
import { signInUrlForHere } from '@/platform/auth/sign-in-url';
import { DalHttpError } from '@/composition/data/dal-http-error';

/** Installs the DAL and loads the store. It renders its children at once; HydrationGate holds back data-driven content. */
export function StoreProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    async function init() {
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
        await moveLegacyOkrs(dal, new Date().toISOString()).catch((error: unknown) => {
          console.error('[store-provider] Could not move the portfolio OKRs into objectives.', error);
          toast.error('Could not move the OKRs into objectives. Reload to try again.');
        });
        await Promise.all([state.loadPrismData(), state.loadObjectives(), state.loadScorecards()]);
        rederivePrism();

        // The pages show a control only to a role the API lets use it (D-02). Loaded here, not on
        // every page: the auth client stays out of localStorage mode's bundle.
        if (isAuthEnabled()) {
          const { authClient } = await import('@/platform/auth/auth-client');
          const { data } = await authClient.getSession();
          useStore.setState({ viewerRole: data?.user ? getUserRole(data.user) : null });
        }

        useStore.setState({ isHydrated: true });
      } catch (error) {
        // Signed out since the page was served (D-06): sign in again, on a fresh page, rather than
        // keep whatever this tab's store holds.
        if (error instanceof DalHttpError && error.status === 401) {
          window.location.replace(signInUrlForHere());
          return;
        }
        console.error('Failed to hydrate store:', error);
        toast.error('Failed to load saved data. Starting fresh.');
        useStore.setState({ isHydrated: true });
      }
    }
    init();
  }, []);

  return children;
}
