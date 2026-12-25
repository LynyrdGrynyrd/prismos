'use client';

import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { useStore } from '@/composition/store';
import { reloadSharedData } from '@/composition/store/reload-shared-data';
import { watchSharedData } from '@/composition/data/dal-client';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { loadApp } from './load-app';

/** How old a team's page may be when someone comes back to it before it is read again. */
const STALE_AFTER_MS = 30_000;

/** DB mode: reads the shared data again when someone comes back to the page, for what colleagues changed meanwhile. */
function rereadOnReturn(): () => void {
  let readAt = Date.now();
  const onReturn = async () => {
    if (document.visibilityState !== 'visible' || Date.now() - readAt < STALE_AFTER_MS) return;
    const previous = readAt;
    readAt = Date.now();
    // A laptop just opened may have no network yet, and a read that fails takes the page's data for not loaded.
    const reachable = await fetch('/api/health').then((response) => response.ok, () => false);
    if (reachable) await reloadSharedData();
    else readAt = previous;
  };
  const listener = () => void onReturn();
  window.addEventListener('focus', listener);
  document.addEventListener('visibilitychange', listener);
  return () => {
    window.removeEventListener('focus', listener);
    document.removeEventListener('visibilitychange', listener);
  };
}

/**
 * Loads the store and keeps it in step: with the browser's other tabs in localStorage mode, with the
 * team when someone comes back to the page in DB mode. It renders its children at once;
 * HydrationGate holds back data-driven content.
 */
export function StoreProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    void loadApp();
  }, []);

  // Once everything is read, also when only Try again got there: a page missing a part has no whole copy to keep.
  const loaded = useStore((state) => state.isHydrated && state.loadFailures.length === 0);
  useEffect(() => {
    if (!loaded) return;
    return isAuthEnabled() ? rereadOnReturn() : watchSharedData((kinds) => void reloadSharedData(kinds));
  }, [loaded]);

  return children;
}
