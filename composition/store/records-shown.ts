import type { SharedData } from '@/composition/data/shared-data';
import type { AppStore } from './index';

/** Each kind's records as the store holds them. */
export const recordsShown = (s: AppStore): Record<SharedData, readonly { id: string; updatedAt: string }[]> => ({
  projects: s.prismProjects,
  ideas: s.prismIdeas,
  portfolio: s.prismPortfolio ? [s.prismPortfolio] : [],
  gateReviews: s.gateReviews,
  postLaunchReviews: s.postLaunchReviews,
  scenarios: s.scenarios,
  objectives: s.objectives,
  scorecards: s.scorecards,
});
