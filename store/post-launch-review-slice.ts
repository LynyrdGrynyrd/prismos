/**
 * PrismOS Post-Launch Review Slice — stores post-launch review records.
 *
 * Loads and saves through the DAL only (see `persist` in prism-project-write.ts).
 *
 * Cross-slice write: when a review is submitted, this slice sets
 * `project.postLaunchReviewComplete` and `project.hitRateMet` on the
 * parent PrismProject (owned by prism-project-slice). The state type
 * is AppStore to enable this cross-slice access.
 */

import { produce } from 'immer';
import type { StateCreator } from 'zustand';
import type { PostLaunchReview } from '@/types/post-launch-review';
import type { AppStore } from './index';
import { getDAL } from './dal-provider';
import { dalWriteError, finalizePrismProjectUpdate, persist, persistPrismProjectUpdate } from './prism-project-write';

let postLaunchReviewLoadPromise: Promise<void> | null = null;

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
  /** Load reviews through the DAL. */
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
      try {
        const records = await getDAL().postLaunchReviews.list();
        set({ postLaunchReviews: records, isPostLaunchReviewsHydrated: true });
      } catch (err) {
        console.error('[post-launch-review-slice] DAL load failed.', err);
        set({ postLaunchReviews: [], isPostLaunchReviewsHydrated: true });
      }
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

        updatedProject = syncPostLaunchProjectState(state, review.projectId, (project) => {
          project.postLaunchReviewComplete = true;
          project.hitRateMet = review.metFinancialObjectives;
        });
      }),
    );

    persist((dal) => dal.postLaunchReviews.create(newReview));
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

        // If metFinancialObjectives was updated, propagate to the parent project
        if (patch.metFinancialObjectives !== undefined) {
          updatedProject = syncPostLaunchProjectState(state, record.projectId, (project) => {
            project.hitRateMet = patch.metFinancialObjectives;
          });
        }
      }),
    );

    if (updated) {
      const review = updated;
      persist((dal) => dal.postLaunchReviews.update(id, review));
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

    persist((dal) => dal.postLaunchReviews.delete(id));
    persistPrismProjectUpdate(deletedProjectId ?? '', updatedProject, dalWriteError);
  },
});
