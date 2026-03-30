/**
 * Shared localStorage persistence helper for prismProjects.
 *
 * Extracted from prism-project-slice.ts so that evaluation and financial slices
 * can call it after mutating prismProjects without creating a circular dependency.
 *
 * The key must match the one used in prism-project-slice.ts.
 */

import type { PrismProject } from '@/types/prism-project';
import { isDALInitialized, tryGetDAL } from './dal-provider';

const PROJECTS_KEY = 'prismos-prism-projects';

export function saveProjectsToStorage(projects: PrismProject[]): void {
  // When DAL is initialized, the individual slice DAL calls handle persistence.
  // This function still writes to localStorage as a secondary fallback/cache.
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  } catch (error) {
    console.error('[prism-storage] Failed to write projects to localStorage.', error);
  }

  // Also delegate to DAL bulk write when available (e.g. during initial seeding)
  if (isDALInitialized()) {
    try {
      tryGetDAL()?.projects.bulkCreate(projects).catch(console.error);
    } catch {
      // DAL not ready — fall through silently
    }
  }
}
