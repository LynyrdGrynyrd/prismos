import type { SharedData } from '@/composition/data/shared-data';
import { flushQueuedPrismProjectWrites } from '@/modules/projects/state';
import { useStore, type AppStore } from './index';
import { rederivePrism } from './rederive-prism';
import { savesSettled } from './shared-records';

const LOADERS: Record<SharedData, (state: AppStore) => Promise<void>> = {
  projects: (state) => state.loadPrismData(),
  ideas: (state) => state.loadIdeas(),
  portfolio: (state) => state.loadPortfolio(),
  gateReviews: (state) => state.loadGateReviews(),
  scenarios: (state) => state.loadScenarios(),
  postLaunchReviews: (state) => state.loadPostLaunchReviews(),
  objectives: (state) => state.loadObjectives(),
  scorecards: (state) => state.loadScorecards(),
};

const EVERY_KIND = Object.keys(LOADERS) as SharedData[];

/**
 * Re-reads shared data from the DAL into the store: every kind, or those another tab changed. A
 * project edit still waiting to be saved goes first, and saves on their way get their answer, so the
 * reload cannot drop one; when the record has changed underneath, that save is refused and says so.
 */
export async function reloadSharedData(kinds: readonly SharedData[] = EVERY_KIND): Promise<void> {
  await flushQueuedPrismProjectWrites();
  await savesSettled();
  const loaders = new Set(kinds.map((kind) => LOADERS[kind]));
  await Promise.all([...loaders].map((load) => load(useStore.getState())));
  rederivePrism();
}
