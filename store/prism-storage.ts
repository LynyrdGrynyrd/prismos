/**
 * Shared localStorage persistence helper for prismProjects.
 *
 * Extracted from prism-project-slice.ts so that evaluation and financial slices
 * can call it after mutating prismProjects without creating a circular dependency.
 *
 * The key must match the one used in prism-project-slice.ts.
 */

import type { PrismProject } from '@/types/prism-project';
import { isDbModeEnabled } from './dal-provider';

const PROJECTS_KEY = 'prismos-prism-projects';

export function saveProjectsToStorage(projects: PrismProject[]): void {
  if (isDbModeEnabled()) return;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  } catch (error) {
    console.error('[prism-storage] Failed to write projects to localStorage.', error);
  }
}
