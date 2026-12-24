/**
 * PrismOS Post-Launch Review Slice — stores post-launch review records.
 *
 * Loads and saves through the DAL only (composition/store/shared-records.ts).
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
import { loadShared, recordWriter, withStored } from '@/composition/store/shared-records';
import { editProject, flushQueuedPrismProjectWrites, persistPrismProjectUpdate, undoProjectEdits } from '@/modules/projects/state';

/** The project carries the verdict and the launch date of the review that stands. */
function carryVerdict(project: PrismProject, reviews: readonly PostLaunchReview[]) {
  const standing = standingReview(reviews, project.id);
  if (!standing) return;
  project.hitRateMet = standing.metFinancialObjectives;
  if (standing.actualLaunchDate !== undefined) project.actualLaunchDate = standing.actualLaunchDate;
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
   * Also sets `postLaunchReviewComplete`, `hitRateMet` and the review's `actualLaunchDate` on the
   * parent project; a Final review sets its status to completed. Resolves to whether both were
   * saved; so do the actions below. A refused review leaves the project as it was.
   */
  addPostLaunchReview: (review: Omit<PostLaunchReview, 'id' | 'createdAt' | 'updatedAt'>) => Promise<boolean>;
  /**
   * Partially update an existing review by id; an optional field set to `undefined` is cleared. The
   * review type, which acted on the project, stays.
   */
  updatePostLaunchReview: (id: string, patch: Patch<Omit<PostLaunchReview, 'id' | 'createdAt' | 'reviewType'>>) => Promise<boolean>;
  /** Delete a review by id. Deleting the project's last Final review reopens it. */
  deletePostLaunchReview: (id: string) => Promise<boolean>;
}

// ---------------------------------------------------------------------------
// Slice creator
// ---------------------------------------------------------------------------

export const createPostLaunchReviewSlice: StateCreator<AppStore, [], [], PostLaunchReviewSlice> = (set, get) => {
  const writer = recordWriter<PostLaunchReview>({
    name: () => 'the post-launch review',
    putBack: (id, stored) => set((state) => ({ postLaunchReviews: withStored(state.postLaunchReviews, id, stored) })),
    reload: () => get().loadPostLaunchReviews(),
  });

  /** The project's side of a review write: saved after the review, or put back when the review was refused. */
  async function withProject(review: Promise<boolean>, project: AppStore['prismProjects'][number] | undefined): Promise<boolean> {
    if (!(await review)) {
      if (project) undoProjectEdits(project.id);
      return false;
    }
    // The project as it stands now: an edit made while the review was saving goes along.
    persistPrismProjectUpdate(project && get().prismProjects.find((p) => p.id === project.id));
    return flushQueuedPrismProjectWrites();
  }

  return {
    postLaunchReviews: [],
    isPostLaunchReviewsHydrated: false,

    loadPostLaunchReviews: () =>
      loadShared(set, 'postLaunchReviews', (dal) => dal.postLaunchReviews.list(), (postLaunchReviews) => {
        writer.remember(postLaunchReviews);
        return { postLaunchReviews, isPostLaunchReviewsHydrated: true };
      }),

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

      return withProject(writer.save(newReview, (dal) => dal.postLaunchReviews.create(newReview)), updatedProject);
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

      if (!updated) return Promise.resolve(false);
      const review = updated;
      return withProject(writer.save(review, (dal) => dal.postLaunchReviews.update(id, review)), updatedProject);
    },

    deletePostLaunchReview: (id) => {
      const deleted = get().postLaunchReviews.find((r) => r.id === id);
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

      if (!deleted) return Promise.resolve(false);
      return withProject(writer.remove(deleted, (dal) => dal.postLaunchReviews.delete(id)), updatedProject);
    },
  };
};
