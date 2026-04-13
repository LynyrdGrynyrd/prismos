/**
 * PrismOS Post-Launch Review Slice — stores post-launch review records.
 *
 * Persists to localStorage key `prismos-post-launch-reviews`.
 * Zod safeParse on every hydration; silent recovery to empty array on failure.
 *
 * Cross-slice write: when a review is submitted, this slice sets
 * `project.postLaunchReviewComplete` and `project.hitRateMet` on the
 * parent PrismProject (owned by prism-project-slice). The state type
 * is AppStore to enable this cross-slice access.
 */

import { produce } from 'immer';
import { toast } from 'sonner';
import type { StateCreator } from 'zustand';
import { PostLaunchReviewSchema } from '@/types/post-launch-review';
import type { PostLaunchReview } from '@/types/post-launch-review';
import type { AppStore } from './index';
import { tryGetDAL, isDALInitialized, isDbModeEnabled } from './dal-provider';
import { finalizePrismProjectUpdate, persistPrismProjectUpdate } from './prism-project-write';

let postLaunchReviewLoadPromise: Promise<void> | null = null;

// ---------------------------------------------------------------------------
// localStorage key
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'prismos-post-launch-reviews';

// ---------------------------------------------------------------------------
// localStorage helpers
// ---------------------------------------------------------------------------

function loadFromStorage(): PostLaunchReview[] {
  if (isDbModeEnabled()) return [];
  if (typeof window === 'undefined') return [];

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    const records: PostLaunchReview[] = [];
    for (const item of parsed) {
      const result = PostLaunchReviewSchema.safeParse(item);
      if (result.success) {
        records.push(result.data);
      } else {
        console.warn('[post-launch-review-slice] Skipping invalid record on hydration.', result.error.issues);
      }
    }
    return records;
  } catch (error) {
    console.warn('[post-launch-review-slice] Failed to read from localStorage, using empty array.', error);
    return [];
  }
}

function saveReviewsToStorage(records: PostLaunchReview[]): void {
  if (isDbModeEnabled()) return;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch (error) {
    console.error('[post-launch-review-slice] Failed to write to localStorage.', error);
  }
}

function dalWriteError(error: unknown): void {
  console.error('DAL write failed:', error);
  toast.error('Save failed — your changes may not persist.');
}

function syncPostLaunchProjectState(
  state: AppStore,
  projectId: string,
  mutate: (project: AppStore['prismProjects'][number]) => void,
) {
  const project = state.prismProjects.find((candidate) => candidate.id === projectId);
  if (!project) {
    console.error(`[post-launch-review-slice] project ${projectId} not found`);
    return undefined;
  }

  mutate(project);
  return finalizePrismProjectUpdate(state, projectId);
}

// ---------------------------------------------------------------------------
// Slice interface
// ---------------------------------------------------------------------------

export interface PostLaunchReviewSlice {
  /** All persisted post-launch reviews. */
  postLaunchReviews: PostLaunchReview[];
  /** Whether post-launch reviews have been loaded at least once for this app session. */
  isPostLaunchReviewsHydrated: boolean;
  /** Load reviews from DAL (with localStorage fallback) or localStorage. */
  loadPostLaunchReviews: () => Promise<void>;
  /**
   * Add a post-launch review. Generates id and timestamps.
   * Also sets `postLaunchReviewComplete` and `hitRateMet` on the parent project.
   */
  addPostLaunchReview: (review: Omit<PostLaunchReview, 'id' | 'createdAt' | 'updatedAt'>) => void;
  /** Partially update an existing review by id. */
  updatePostLaunchReview: (id: string, patch: Partial<Omit<PostLaunchReview, 'id' | 'createdAt'>>) => void;
  /** Delete a review by id. */
  deletePostLaunchReview: (id: string) => void;
}

// ---------------------------------------------------------------------------
// Slice creator
// ---------------------------------------------------------------------------

export const createPostLaunchReviewSlice: StateCreator<AppStore, [], [], PostLaunchReviewSlice> = (set) => ({
  postLaunchReviews: [],
  isPostLaunchReviewsHydrated: false,

  loadPostLaunchReviews: () => {
    if (postLaunchReviewLoadPromise) return postLaunchReviewLoadPromise;

    postLaunchReviewLoadPromise = (async () => {
      if (isDALInitialized()) {
        const dal = tryGetDAL();
        if (!dal) {
          throw new Error('[post-launch-review-slice] DAL marked initialized but unavailable.');
        }

        try {
          const records = await dal.postLaunchReviews.list();
          set({ postLaunchReviews: records, isPostLaunchReviewsHydrated: true });
          return;
        } catch (err) {
          console.error('[post-launch-review-slice] DAL load failed.', err);
          set({ postLaunchReviews: [], isPostLaunchReviewsHydrated: true });
          return;
        }
      }

      set({ postLaunchReviews: loadFromStorage(), isPostLaunchReviewsHydrated: true });
    })().finally(() => {
      postLaunchReviewLoadPromise = null;
    });

    return postLaunchReviewLoadPromise;
  },

  addPostLaunchReview: (review) => {
    const now = new Date().toISOString();
    const newReview: PostLaunchReview = {
      ...review,
      id: `plr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      createdAt: now,
      updatedAt: now,
    };
    let updatedProject: AppStore['prismProjects'][number] | undefined;

    set(
      produce((state: AppStore) => {
        state.postLaunchReviews.push(newReview);
        saveReviewsToStorage(state.postLaunchReviews);

        updatedProject = syncPostLaunchProjectState(state, review.projectId, (project) => {
          project.postLaunchReviewComplete = true;
          project.hitRateMet = review.metFinancialObjectives;
        });
      }),
    );

    tryGetDAL()?.postLaunchReviews.create(newReview).catch(dalWriteError);
    persistPrismProjectUpdate(review.projectId, updatedProject, dalWriteError);
  },

  updatePostLaunchReview: (id, patch) => {
    let updated: PostLaunchReview | undefined;
    let updatedProject: AppStore['prismProjects'][number] | undefined;

    set(
      produce((state: AppStore) => {
        const idx = state.postLaunchReviews.findIndex((r) => r.id === id);
        if (idx === -1) return;

        const record = {
          ...state.postLaunchReviews[idx]!,
          ...patch,
          updatedAt: new Date().toISOString(),
        };
        state.postLaunchReviews[idx] = record;
        updated = record;
        saveReviewsToStorage(state.postLaunchReviews);

        // If metFinancialObjectives was updated, propagate to the parent project
        if (patch.metFinancialObjectives !== undefined) {
          updatedProject = syncPostLaunchProjectState(state, record.projectId, (project) => {
            project.hitRateMet = patch.metFinancialObjectives;
          });
        }
      }),
    );

    if (updated) {
      tryGetDAL()?.postLaunchReviews.update(id, updated).catch(dalWriteError);
    }
    persistPrismProjectUpdate(updated?.projectId ?? '', updatedProject, dalWriteError);
  },

  deletePostLaunchReview: (id) => {
    let deletedProjectId: string | undefined;
    let updatedProject: AppStore['prismProjects'][number] | undefined;

    set(
      produce((state: AppStore) => {
        const review = state.postLaunchReviews.find((r) => r.id === id);
        state.postLaunchReviews = state.postLaunchReviews.filter((r) => r.id !== id);
        saveReviewsToStorage(state.postLaunchReviews);

        // If this was the only review for the project, reset the flags
        if (review) {
          deletedProjectId = review.projectId;
          const remainingForProject = state.postLaunchReviews.filter((r) => r.projectId === review.projectId);
          if (remainingForProject.length === 0) {
            updatedProject = syncPostLaunchProjectState(state, review.projectId, (project) => {
              project.postLaunchReviewComplete = false;
              project.hitRateMet = undefined;
            });
          }
        }
      }),
    );

    tryGetDAL()?.postLaunchReviews.delete(id).catch(dalWriteError);
    persistPrismProjectUpdate(deletedProjectId ?? '', updatedProject, dalWriteError);
  },
});
