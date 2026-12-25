'use client';

import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { useStore } from '@/composition/store';
import { reloadSharedData } from '@/composition/store/reload-shared-data';
import { watchSharedData } from '@/composition/data/dal-client';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { loadApp } from './load-app';
import { watchTeam } from './watch-team';

/**
 * Loads the store and keeps it in step: with the browser's other tabs in localStorage mode, with the
 * team in DB mode. It renders its children at once; HydrationGate holds back data-driven content.
 */
export function StoreProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    void loadApp();
  }, []);

  // Once everything is read, also when only Try again got there: a page missing a part has no whole copy to keep.
  const loaded = useStore((state) => state.isHydrated && state.loadFailures.length === 0);
  useEffect(() => {
    if (!loaded) return;
    return isAuthEnabled() ? watchTeam() : watchSharedData((kinds) => void reloadSharedData(kinds));
  }, [loaded]);

  return children;
}
