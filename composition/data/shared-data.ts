import type { STORAGE_KEYS } from '@/platform/storage/client-storage';

/** The kinds of shared data the store loads, by their name in `STORAGE_KEYS`. */
export type SharedData = Exclude<keyof typeof STORAGE_KEYS, 'portfolioSettings'>;

/** Every kind of stored data as a sentence names it. A missing one fails the typecheck. */
export const SHARED_DATA_LABELS: Record<keyof typeof STORAGE_KEYS, string> = {
  projects: 'projects',
  ideas: 'ideas',
  portfolio: 'portfolio details',
  portfolioSettings: 'portfolio settings',
  gateReviews: 'gate reviews',
  scenarios: 'scenarios',
  postLaunchReviews: 'post-launch reviews',
  objectives: 'objectives',
  scorecards: 'scorecards',
};

/** "projects", "projects and ideas", "projects, ideas and objectives". */
export function listOfLabels(kinds: readonly (keyof typeof STORAGE_KEYS)[]): string {
  const labels = kinds.map((kind) => SHARED_DATA_LABELS[kind]);
  return labels.length < 2 ? labels.join('') : `${labels.slice(0, -1).join(', ')} and ${labels.at(-1)}`;
}

/** The kinds every page loads with the app. Without one of them a page would state something false, so none shows. */
export const CORE_DATA: readonly SharedData[] = ['projects', 'ideas', 'portfolio', 'objectives', 'scorecards'];
