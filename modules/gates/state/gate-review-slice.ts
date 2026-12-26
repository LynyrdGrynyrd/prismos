/**
 * Pippin Gate Review Slice — stores GateReviewRecord entries.
 *
 * Loads and saves through the DAL only (composition/store/shared-records.ts; a decision,
 * which moves its project, through `saveProjectNow`).
 */

import { current, produce } from 'immer';
import { toast } from 'sonner';
import type { StateCreator } from 'zustand';
import { assumptionsAtGate, decisionOutcome, gateSnapshot, reviewGate } from '@/modules/gates/model/decision-outcome';
import { byRecorded, isGoDecision, type GateProjectState, type GateReviewRecord } from '@/modules/gates/model/gate-review';
import { getStageLabel, stagesFor, type KillReason, type LcaStatus, type PrismProject, type StageGateStage } from '@/modules/projects/model';
import type { AppStore } from '@/composition/store/index';
import { loadShared, recordWriter, withStored } from '@/composition/store/shared-records';
import { editProject, saveProjectNow } from '@/modules/projects/state';

/** A decision as the form gives it; the slice adds the project states and the snapshot. */
export type GateDecisionInput = Omit<
  GateReviewRecord,
  'id' | 'before' | 'after' | 'snapshot' | 'createdAt' | 'updatedAt'
> & {
  /** Recycle only: the stage to go back to (the current one when absent). */
  returnStage?: StageGateStage;
  /** Kill only: why. */
  killReason?: KillReason;
  /** The project's life cycle assessment status, when the review changes it. */
  lcaStatus?: LcaStatus;
};

const stateOf = ({ stage, gateNumber, status, nextGateDate, gateReviewRequestedAt, lcaStatus, killReason }: PrismProject): GateProjectState => ({
  stage,
  gateNumber,
  status,
  nextGateDate: nextGateDate ?? null,
  gateReviewRequestedAt: gateReviewRequestedAt ?? null,
  lcaStatus: lcaStatus ?? null,
  ...(killReason === undefined ? {} : { killReason }),
});

// ---------------------------------------------------------------------------
// Slice interface
// ---------------------------------------------------------------------------

export interface GateReviewSlice {
  /** All persisted gate review records. */
  gateReviews: GateReviewRecord[];
  /** Whether gate review records have been loaded at least once for this app session. */
  isGateReviewsHydrated: boolean;
  /** Load gate reviews through the DAL. */
  loadGateReviews: () => Promise<void>;
  /**
   * Records a decision at the project's review gate and applies its effect: one producer
   * pushes the review, moves the project through `editProject`, and stores where the project
   * stood before and after, with a snapshot taken after. Returns the review, or undefined when
   * the project takes no review at the gate the form was filled in for: it is killed or completed, no
   * gate closes its stage, or someone else has moved it past that gate since. Both are stored
   * in one write; a refused one is reported and leaves neither. `onSettled` hears which.
   */
  recordGateDecision: (input: GateDecisionInput, onSettled?: (saved: boolean) => void) => GateReviewRecord | undefined;
  /** Update a review's notes. Decision, gate, date and the recorded project states are fixed once saved. */
  updateGateReview: (
    id: string,
    patch: Partial<Omit<GateReviewRecord, 'id' | 'projectId' | 'gateNumber' | 'decision' | 'reviewDate' | 'before' | 'after' | 'snapshot' | 'createdAt' | 'updatedAt'>>,
  ) => Promise<boolean>;
  /**
   * Undo a project's latest decision: put the project back where it stood before it, then delete
   * the review. Refuses, saying why and changing nothing, any other review and a project that cannot
   * go back. `onSettled` hears whether both were stored; a refused write is reported and undoes nothing.
   */
  deleteGateReview: (id: string, onSettled?: (saved: boolean) => void) => boolean;
  /** Dates a Conditional Go condition met, in the review that holds it now. */
  markGateConditionMet: (reviewId: string, conditionId: string) => void;
}

// ---------------------------------------------------------------------------
// Slice creator
// ---------------------------------------------------------------------------

export const createGateReviewSlice: StateCreator<AppStore, [], [], GateReviewSlice> = (set, get) => {
  const show = (id: string, review: GateReviewRecord | undefined) =>
    set((state) => ({ gateReviews: withStored(state.gateReviews, id, review) }));
  const writer = recordWriter<GateReviewRecord>({
    name: (review) => `the Gate ${review.gateNumber} review`,
    putBack: show,
    reload: () => get().loadGateReviews(),
  });

  return {
    gateReviews: [],
    isGateReviewsHydrated: false,

    loadGateReviews: () =>
      loadShared(set, 'gateReviews', (dal) => dal.gateReviews.list(), (gateReviews) => {
        writer.remember(gateReviews);
        return { gateReviews, isGateReviewsHydrated: true };
      }),

    recordGateDecision: ({ returnStage, killReason, lcaStatus, ...input }, onSettled) => {
      let recorded: GateReviewRecord | undefined;
      let settled: PrismProject | undefined;
      // The Ps conversion in force, frozen with the decision.
      const { psModel } = get().portfolioSettings;
      set(
        produce((state: AppStore) => {
          const draft = state.prismProjects.find((p) => p.id === input.projectId);
          if (!draft) return;
          const project = current(draft);
          const gate = reviewGate(project);
          if (gate === null || gate !== input.gateNumber) return;
          const after = decisionOutcome(project, input.decision, returnStage);
          // A decision that changes nothing on the project (a Hold on one on hold) is still stored with it.
          settled =
            editProject(
              state,
              project.id,
              (p) => {
                Object.assign(p, after);
                if (killReason !== undefined) p.killReason = killReason;
                if (isGoDecision(input.decision) && input.nextGateDate !== undefined) p.nextGateDate = input.nextGateDate;
                // The decision answers a requested review.
                delete p.gateReviewRequestedAt;
                if (lcaStatus !== undefined) p.lcaStatus = lcaStatus;
              },
              { viaGateDecision: true },
            ) ?? project;
          const now = new Date().toISOString();
          recorded = {
            ...input,
            id: `gr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            before: stateOf(project),
            after: stateOf(settled),
            // Due by the gate the meeting decided, not by the one the decision moves the project to.
            snapshot: { ...gateSnapshot(settled, now, psModel), ...assumptionsAtGate(project, gate) },
            createdAt: now,
            updatedAt: now,
          };
          state.gateReviews.push(recorded);
        }),
      );
      if (recorded && settled) {
        const [review, project] = [recorded, settled];
        void saveProjectNow(project, (dal) => dal.gateReviews.record(review, project)).then((saved) => {
          if (saved) writer.note(review);
          else {
            show(review.id, undefined);
            // Refused because someone else decided first: the form names their decision.
            void get().loadGateReviews();
          }
          onSettled?.(saved);
        });
      }
      return recorded;
    },

    updateGateReview: async (id, patch) => {
      const existing = get().gateReviews.find((r) => r.id === id);
      if (!existing) return false;
      const updated: GateReviewRecord = { ...existing, ...patch, updatedAt: new Date().toISOString() };
      show(id, updated);
      return writer.save(updated, (dal) => dal.gateReviews.update(id, updated));
    },

    deleteGateReview: (id, onSettled) => {
      const review = get().gateReviews.find((r) => r.id === id);
      if (!review) return false;
      const latest = get()
        .gateReviews.filter((r) => r.projectId === review.projectId)
        .toSorted(byRecorded)
        .at(-1);
      if (latest?.id !== id) {
        toast.error('Only the latest decision can be undone.');
        return false;
      }

      const { before } = review;
      const project = get().prismProjects.find((p) => p.id === review.projectId);
      // The process may have changed since: a stage it does not have is nowhere to go back to.
      if (before && project && !stagesFor(project.processVariant).includes(before.stage)) {
        toast.error(`This decision cannot be undone: the project's process has no ${getStageLabel(before.stage)} stage now.`);
        return false;
      }
      let restored: PrismProject | undefined;
      set(
        produce((state: AppStore) => {
          if (before) {
            restored = editProject(
              state,
              review.projectId,
              (p) => {
                const { nextGateDate, gateReviewRequestedAt, lcaStatus, ...where } = before;
                Object.assign(p, where);
                // Reviews recorded before Undo did not keep the date: leave it.
                if (nextGateDate === null) delete p.nextGateDate;
                else if (nextGateDate !== undefined) p.nextGateDate = nextGateDate;
                if (gateReviewRequestedAt) p.gateReviewRequestedAt = gateReviewRequestedAt;
                // Put back the LCA status only when this review changed it.
                if (lcaStatus !== undefined && lcaStatus !== review.after?.lcaStatus) {
                  if (lcaStatus === null) delete p.lcaStatus;
                  else p.lcaStatus = lcaStatus;
                }
              },
              { viaGateDecision: true },
            );
          }
          state.gateReviews = state.gateReviews.filter((r) => r.id !== id);
        }),
      );

      void (async () => {
        // The project first: its save is the one that can be refused, and the review must outlive that.
        const back = restored;
        const isBack = !back || (await saveProjectNow(back, (dal) => dal.projects.update(back.id, back)));
        if (!isBack) show(id, review);
        onSettled?.(isBack && (await writer.remove(review, (dal) => dal.gateReviews.delete(id))));
      })();
      return true;
    },

    markGateConditionMet: (reviewId, conditionId) => {
      const conditions = get().gateReviews.find((r) => r.id === reviewId)?.conditions;
      if (!conditions) return;
      const metAt = new Date().toISOString();
      void get().updateGateReview(reviewId, {
        conditions: conditions.map((c) => (c.id === conditionId ? { ...c, metAt } : c)),
      });
    },
  };
};
