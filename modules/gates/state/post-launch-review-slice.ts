/**
 * PrismOS Post-Launch Review Slice — stores post-launch review records.
 *
 * Loads and saves through the DAL only (see `persist` in prism-project-write.ts).
 *
 * Cross-slice write: when a review is submitted, this slice sets
 * `project.postLaunchReviewComplete`, `project.hitRateMet` and the review's
 * `actualLaunchDate` on the parent PrismProject (owned by prism-project-slice),
 * and a Final review completes it. The state type is AppStore to enable this
 * cross-slice access.
 */

import { produce } from 'immer';
import type { StateCreator } from 'zustand';
import { standingReview, type PostLaunchReview } from '@/modules/gates/model/post-launch-review';
import type { PrismProject } from '@/modules/projects/model';
import { applyPatch, type Patch } from '@/shared/lib/patch';
import type { AppStore } from '@/composition/store/index';
import { getDAL } from '@/composition/store/dal-provider';
import { editProject, persist, persistPrismProjectUpdate } from '@/modules/projects/state';

/** The project carries the verdict and the launch date of the review that stands. */
function carryVerdict(project: PrismProject, reviews: readonly PostLaunchReview[]) {
  const standing = standingReview(reviews, project.id);
  if (!standing) return;
  project.hitRateMet = standing.metFinancialObjectives;
  if (standing.actualLaunchDate !== undefined) project.actualLaunchDate = standing.actualLaunchDate;
}

let postLaunchReviewLoadPromise: Promise<void> | null = null;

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
   * Also sets `postLaunchReviewComplete`, `hitRateMet` and the review's `actualLaunchDate` on the
   * parent project; a Final review sets its status to completed.
   */
  addPostLaunchReview: (review: Omit<PostLaunchReview, 'id' | 'createdAt' | 'updatedAt'>) => void;
  /**
   * Partially update an existing review by id; an optional field set to `undefined` is cleared. The
   * review type, which acted on the project, stays.
   */
  updatePostLaunchReview: (id: string, patch: Patch<Omit<PostLaunchReview, 'id' | 'createdAt' | 'reviewType'>>) => void;
  /** Delete a review by id. Deleting the project's last Final review reopens it. */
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
        // Not loaded: a count built on an empty list would read as fact. The next mount reads again.
        set({ isPostLaunchReviewsHydrated: false });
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

        updatedProject = editProject(state, review.projectId, (project) => {
          project.postLaunchReviewComplete = true;
          project.hitRateMet = review.metFinancialObjectives;
          if (review.actualLaunchDate !== undefined) project.actualLaunchDate = review.actualLaunchDate;
          if (review.reviewType === 'final') project.status = 'completed';
        });
      }),
    );

    persist((dal) => dal.postLaunchReviews.create(newReview));
    persistPrismProjectUpdate(updatedProject);
  },

  updatePostLaunchReview: (id, patch) => {
    let updated: PostLaunchReview | undefined;
    let updatedProject: AppStore['prismProjects'][number] | undefined;

    set(
      produce((state: AppStore) => {
        const idx = state.postLaunchReviews.findIndex((r) => r.id === id);
        if (idx === -1) return;

        const record = applyPatch<PostLaunchReview>({ ...state.postLaunchReviews[idx]! }, { ...patch, updatedAt: new Date().toISOString() });
        state.postLaunchReviews[idx] = record;
        updated = record;
        updatedProject = editProject(state, record.projectId, (project) => {
          carryVerdict(project, state.postLaunchReviews);
        });
      }),
    );

    if (updated) {
      const review = updated;
      persist((dal) => dal.postLaunchReviews.update(id, review));
    }
    persistPrismProjectUpdate(updatedProject);
  },

  deletePostLaunchReview: (id) => {
    let updatedProject: AppStore['prismProjects'][number] | undefined;

    set(
      produce((state: AppStore) => {
        const review = state.postLaunchReviews.find((r) => r.id === id);
        state.postLaunchReviews = state.postLaunchReviews.filter((r) => r.id !== id);

        // The last review resets the flags; the last Final review reopens the project it completed.
        if (review) {
          const remainingForProject = state.postLaunchReviews.filter((r) => r.projectId === review.projectId);
          const reopen = review.reviewType === 'final' && !remainingForProject.some((r) => r.reviewType === 'final');
          updatedProject = editProject(state, review.projectId, (project) => {
            if (remainingForProject.length === 0) {
              project.postLaunchReviewComplete = false;
              delete project.hitRateMet;
            } else {
              carryVerdict(project, remainingForProject);
            }
            if (reopen && project.status === 'completed') project.status = 'active';
          });
        }
      }),
    );

    persist((dal) => dal.postLaunchReviews.delete(id));
    persistPrismProjectUpdate(updatedProject);
  },
});
