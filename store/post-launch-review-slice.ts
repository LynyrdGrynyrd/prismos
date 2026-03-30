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
import { saveProjectsToStorage } from './prism-storage';
import { tryGetDAL, isDALInitialized } from './dal-provider';

// ---------------------------------------------------------------------------
// localStorage key
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'prismos-post-launch-reviews';

// ---------------------------------------------------------------------------
// localStorage helpers
// ---------------------------------------------------------------------------

function loadFromStorage(): PostLaunchReview[] {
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
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch (error) {
    console.error('[post-launch-review-slice] Failed to write to localStorage.', error);
  }
}

// ---------------------------------------------------------------------------
// Slice interface
// ---------------------------------------------------------------------------

export interface PostLaunchReviewSlice {
  /** All persisted post-launch reviews. */
  postLaunchReviews: PostLaunchReview[];
  /** Load reviews from DAL (with localStorage fallback) or localStorage. */
  loadPostLaunchReviews: () => void;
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

  loadPostLaunchReviews: () => {
    if (isDALInitialized()) {
      tryGetDAL()?.postLaunchReviews.list()
        .then((records) => {
          saveReviewsToStorage(records);
          set({ postLaunchReviews: records });
        })
        .catch((err) => {
          console.error('[post-launch-review-slice] DAL load failed, falling back to localStorage', err);
          set({ postLaunchReviews: loadFromStorage() });
        });
      return;
    }

    set({ postLaunchReviews: loadFromStorage() });
  },

  addPostLaunchReview: (review) => {
    const now = new Date().toISOString();
    const newReview: PostLaunchReview = {
      ...review,
      id: `plr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      createdAt: now,
      updatedAt: now,
    };

    set(
      produce((state: AppStore) => {
        state.postLaunchReviews.push(newReview);
        saveReviewsToStorage(state.postLaunchReviews);

        // Cross-slice write: update the parent project's post-launch flags
        const project = state.prismProjects.find(p => p.id === review.projectId);
        if (project) {
          project.postLaunchReviewComplete = true;
          project.hitRateMet = review.metFinancialObjectives;
          project.updatedAt = now;
          saveProjectsToStorage(state.prismProjects);
        }
      }),
    );

    if (isDALInitialized()) {
      tryGetDAL()?.postLaunchReviews.create(newReview).catch(toast.error);
    }
  },

  updatePostLaunchReview: (id, patch) => {
    let updated: PostLaunchReview | undefined;

    set(
      produce((state: AppStore) => {
        const idx = state.postLaunchReviews.findIndex(r => r.id === id);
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
          const project = state.prismProjects.find(p => p.id === record.projectId);
          if (project) {
            project.hitRateMet = patch.metFinancialObjectives;
            project.updatedAt = new Date().toISOString();
            saveProjectsToStorage(state.prismProjects);
          }
        }
      }),
    );

    if (isDALInitialized() && updated) {
      tryGetDAL()?.postLaunchReviews.update(id, updated).catch(toast.error);
    }
  },

  deletePostLaunchReview: (id) => {
    let deletedProjectId: string | undefined;
    let hasRemainingReviews = false;

    set(
      produce((state: AppStore) => {
        const review = state.postLaunchReviews.find(r => r.id === id);
        state.postLaunchReviews = state.postLaunchReviews.filter(r => r.id !== id);
        saveReviewsToStorage(state.postLaunchReviews);

        // If this was the only review for the project, reset the flags
        if (review) {
          deletedProjectId = review.projectId;
          const remainingForProject = state.postLaunchReviews.filter(
            r => r.projectId === review.projectId,
          );
          hasRemainingReviews = remainingForProject.length > 0;
          if (!hasRemainingReviews) {
            const project = state.prismProjects.find(p => p.id === review.projectId);
            if (project) {
              project.postLaunchReviewComplete = false;
              project.hitRateMet = undefined;
              project.updatedAt = new Date().toISOString();
              saveProjectsToStorage(state.prismProjects);
            }
          }
        }
      }),
    );

    if (isDALInitialized()) {
      tryGetDAL()?.postLaunchReviews.delete(id).catch(toast.error);
    }
  },
});
