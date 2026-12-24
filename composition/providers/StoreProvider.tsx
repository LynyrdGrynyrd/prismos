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
    let mounted = true;
    let stopWatching = () => {};
    void loadApp().then(() => {
      if (!mounted || isAuthEnabled() || useStore.getState().loadFailures.length > 0) return;
      stopWatching = watchSharedData((kinds) => void reloadSharedData(kinds));
    });
    return () => {
      mounted = false;
      stopWatching();
    };
  }, []);

  return children;
}
