'use client';

import { useEffect } from 'react';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';

const BUILD = process.env.NEXT_PUBLIC_BUILD_ID;

/** Deletes the saved copies of the app, except one build's. */
async function dropSavedApps(keep?: string): Promise<void> {
  for (const key of await caches.keys()) {
    if (key.startsWith('app-') && key !== `app-${keep}`) await caches.delete(key);
  }
}

/**
 * Keeps a copy of the app in the browser, so losing the network doesn't replace it with an error page
 * (public/sw.js). Production and localStorage mode only: a team's pages need the server, and `next dev`
 * reuses file names. There it removes what an earlier deployment left.
 */
export function OfflineSupport() {
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('caches' in window)) return;

    let left = false;
    async function setUp() {
      if (process.env.NODE_ENV !== 'production' || isAuthEnabled() || !BUILD) {
        for (const registration of await navigator.serviceWorker.getRegistrations()) await registration.unregister();
        await dropSavedApps();
        return;
      }
      // An older build's pages must not come back after this build has saved data.
      await dropSavedApps(BUILD);
      // About 1 MB to save on a first visit: not on a metered connection.
      const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
      if (connection?.saveData) return;
      // Once the page is usable: saving the app competes with it for the network.
      await new Promise((resolve) => setTimeout(resolve, 3000));
      if (!left) await navigator.serviceWorker.register(`/sw.js?v=${BUILD}`);
    }

    setUp().catch((error: unknown) => console.warn('[offline] The app could not be saved for offline use.', error));
    return () => {
      left = true;
    };
  }, []);

  return null;
}
