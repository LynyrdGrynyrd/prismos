import { resetStorageFailuresForTests } from '@/composition/data/dal-client';
import { useStore, type AppStore } from '@/composition/store';
import { STORAGE_KEYS } from '@/platform/storage/client-storage';

/** Where each stored list lives. */
const KEYS = {
  prismProjects: STORAGE_KEYS.projects,
  prismIdeas: STORAGE_KEYS.ideas,
  gateReviews: STORAGE_KEYS.gateReviews,
  scenarios: STORAGE_KEYS.scenarios,
  postLaunchReviews: STORAGE_KEYS.postLaunchReviews,
  objectives: STORAGE_KEYS.objectives,
  scorecards: STORAGE_KEYS.scorecards,
} as const;

/** Sets the store as a loaded page has it: its lists are in this browser's storage too, so an edit can be saved. */
export function seedStore(state: Partial<AppStore>): void {
  resetStorageFailuresForTests();
  for (const [list, key] of Object.entries(KEYS)) {
    const records = state[list as keyof typeof KEYS];
    if (records) window.localStorage.setItem(key, JSON.stringify(records));
  }
  useStore.setState(state);
}
