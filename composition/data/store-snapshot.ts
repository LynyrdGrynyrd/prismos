import { useStore } from '@/composition/store';
import { makeEmptyPortfolio } from '@/modules/portfolio/model/prism-portfolio';
import { withoutOrphans, type ReplaceAllSnapshot } from './replace-all-snapshot';

/** Everything the store shows, as a JSON export and a replace take it. */
export function storeSnapshot(): ReplaceAllSnapshot {
  const s = useStore.getState();
  return withoutOrphans({
    projects: s.prismProjects,
    ideas: s.prismIdeas,
    portfolio: s.prismPortfolio ?? makeEmptyPortfolio(s.portfolioSettings),
    gateReviews: s.gateReviews,
    postLaunchReviews: s.postLaunchReviews,
    scenarios: s.scenarios,
    objectives: s.objectives,
    scorecards: s.scorecards,
  }).data;
}
