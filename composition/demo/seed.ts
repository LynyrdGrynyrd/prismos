'use client';

import { replaceAll } from '@/composition/data/replace-all';
import { demoSnapshot } from '@/composition/data/replace-all-snapshot';
import { getDAL } from '@/composition/store/dal-provider';
import { DEMO_SEEDED_SETTING } from '@/composition/data/setting-keys';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';

const loadFirstSet = () => import('./materials-set');

/** Whether this browser has never opened the app, as far as storage will say. */
function isNewBrowser(): boolean {
  try {
    return window.localStorage.length === 0;
  } catch {
    return false; // Storage is blocked: seedFirstVisit's own read reports it.
  }
}

// A first visit shows nothing until the sample data is here, so it is fetched while React starts
// rather than after. A failure is seedFirstVisit's to report: it asks again.
if (typeof window !== 'undefined' && !isAuthEnabled() && isNewBrowser()) loadFirstSet().catch(() => {});

/**
 * Stores the first demo set on a browser's first visit. The flag is set first, so clearing the
 * portfolio later, or a seed that fails, never brings the demo back; a visitor who already has
 * any shared data keeps it, since the seed replaces it all. DB mode is a shared database: demo data goes in only through
 * `npm run db:seed`, and its settings route refuses this flag. The demo data loads only here.
 */
export async function seedFirstVisit(): Promise<void> {
  if (isAuthEnabled()) return;
  const dal = getDAL();
  if (await dal.settings.get(DEMO_SEEDED_SETTING)) return;
  await dal.settings.set(DEMO_SEEDED_SETTING, true);
  const lists = await Promise.all([
    dal.projects.list(),
    dal.ideas.list(),
    dal.gateReviews.list(),
    dal.postLaunchReviews.list(),
    dal.scenarios.list(),
    dal.objectives.list(),
    dal.scorecards.list(),
  ]);
  if (lists.some((records) => records.length > 0) || (await dal.portfolio.get())) return;

  const { MATERIALS_SET } = await loadFirstSet();
  await replaceAll(demoSnapshot(MATERIALS_SET));
}
