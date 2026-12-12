import { useStore } from './index';
import { rederivePrism } from './rederive-prism';

/** Re-reads every shared entity from the DAL into the store, after a replace-all or a storage reset. */
export async function reloadSharedData(): Promise<void> {
  const state = useStore.getState();
  await Promise.all([
    state.loadPrismData(),
    state.loadPortfolioSettings(),
    state.loadGateReviews(),
    state.loadScenarios(),
    state.loadPostLaunchReviews(),
    state.loadObjectives(),
    state.loadScorecards(),
  ]);
  rederivePrism();
}
