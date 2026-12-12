'use client';

import { replaceAll } from '@/composition/data/replace-all';
import { getDAL, isDbModeEnabled } from '@/composition/store/dal-provider';

/** Settings key recording that demo data has been seeded once. */
export const DEMO_SEEDED_SETTING = 'prismos-demo-seeded';

/**
 * Stores the first demo set on a browser's first visit. The flag is set first, so clearing the
 * portfolio later, or a seed that fails, never brings the demo back; a visitor who already has
 * any shared data keeps it, since the seed replaces it all. DB mode is a shared database: demo data goes in only through
 * `npm run db:seed`, and its settings route refuses this flag. The demo data loads only here.
 */
export async function seedFirstVisit(): Promise<void> {
  if (isDbModeEnabled()) return;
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

  const { DEMO_SETS } = await import('./demo-sets');
  const [demo] = DEMO_SETS;
  await replaceAll({
    projects: demo.projects,
    ideas: demo.ideas,
    portfolio: demo.portfolio,
    gateReviews: demo.gateReviews,
    postLaunchReviews: [],
    scenarios: [],
    objectives: demo.objectives,
    scorecards: demo.scorecards,
  });
}
