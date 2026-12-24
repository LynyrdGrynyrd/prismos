'use client';

import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { useStore } from '@/composition/store';
import { reloadSharedData } from '@/composition/store/reload-shared-data';
import { watchSharedData } from '@/composition/data/dal-client';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { loadApp } from './load-app';

/**
 * Loads the store and, in localStorage mode, keeps it in step with the browser's other tabs. It
 * renders its children at once; HydrationGate holds back data-driven content.
 */
export function StoreProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    void loadApp();
  }, []);

  // Once everything is read, also when only Try again got there: a page missing a part has no whole copy to keep.
  const loaded = useStore((state) => state.isHydrated && state.loadFailures.length === 0);
  useEffect(() => {
    if (!loaded || isAuthEnabled()) return;
    return watchSharedData((kinds) => void reloadSharedData(kinds));
  }, [loaded]);

  return children;
}
