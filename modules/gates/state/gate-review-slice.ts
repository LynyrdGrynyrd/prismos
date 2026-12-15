/**
 * PrismOS Gate Review Slice — stores GateReviewRecord entries.
 *
 * Loads and saves through the DAL only (see `persist` in prism-project-write.ts).
 */

import { current, produce } from 'immer';
import type { StateCreator } from 'zustand';
import { decisionOutcome, gateSnapshot, reviewGate } from '@/modules/gates/model/decision-outcome';
import { byRecorded, isGoDecision, type GateProjectState, type GateReviewRecord } from '@/modules/gates/model/gate-review';
import type { LcaStatus, PrismProject, StageGateStage } from '@/modules/projects/model';
import type { AppStore } from '@/composition/store/index';
import { getDAL } from '@/composition/store/dal-provider';
import { editProject, persist, persistPrismProjectUpdate } from '@/modules/projects/state';

/** A decision as the form gives it; the slice adds the gate, the project states and the snapshot. */
export type GateDecisionInput = Omit<
  GateReviewRecord,
  'id' | 'gateNumber' | 'before' | 'after' | 'snapshot' | 'createdAt' | 'updatedAt'
> & {
  /** Recycle only: the stage to go back to (the current one when absent). */
  returnStage?: StageGateStage;
  /** The project's life cycle assessment status, when the review changes it (G-13). */
  lcaStatus?: LcaStatus;
};

const stateOf = ({ stage, gateNumber, status, nextGateDate, gateReviewRequestedAt, lcaStatus }: PrismProject): GateProjectState => ({
  stage,
  gateNumber,
  status,
  nextGateDate: nextGateDate ?? null,
  gateReviewRequestedAt: gateReviewRequestedAt ?? null,
  lcaStatus: lcaStatus ?? null,
});

let gateReviewLoadPromise: Promise<void> | null = null;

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
   * Records a decision at the project's review gate and applies its effect (G-03): one producer
   * pushes the review, moves the project through `editProject`, and stores where the project
   * stood before and after, with a snapshot taken after. Returns the review, or undefined when
   * the project takes no review (killed, completed, or no gate closes its stage).
   */
  recordGateDecision: (input: GateDecisionInput) => GateReviewRecord | undefined;
  /** Update a review's notes. Decision, gate, date and the recorded project states are fixed once saved. */
  updateGateReview: (
    id: string,
    patch: Partial<Omit<GateReviewRecord, 'id' | 'projectId' | 'gateNumber' | 'decision' | 'reviewDate' | 'before' | 'after' | 'snapshot' | 'createdAt' | 'updatedAt'>>,
  ) => void;
  /** Delete a project's latest review and put the project back where it stood before it. Refuses any other review. */
  deleteGateReview: (id: string) => boolean;
  /** Dates a Conditional Go condition met, in the review that holds it now (G-10). */
  markGateConditionMet: (reviewId: string, conditionId: string) => void;
}

// ---------------------------------------------------------------------------
// Slice creator
// ---------------------------------------------------------------------------

export const createGateReviewSlice: StateCreator<AppStore, [], [], GateReviewSlice> = (set, get) => ({
  gateReviews: [],
  isGateReviewsHydrated: false,

  loadGateReviews: () => {
    if (gateReviewLoadPromise) return gateReviewLoadPromise;

    gateReviewLoadPromise = (async () => {
      try {
        const records = await getDAL().gateReviews.list();
        set({ gateReviews: records, isGateReviewsHydrated: true });
      } catch (err) {
        console.error('[gate-review-slice] DAL load failed.', err);
        set({ gateReviews: [], isGateReviewsHydrated: true });
      }
    })().finally(() => {
      gateReviewLoadPromise = null;
    });

    return gateReviewLoadPromise;
  },

  recordGateDecision: ({ returnStage, lcaStatus, ...input }) => {
    let recorded: GateReviewRecord | undefined;
    let savedProject: PrismProject | undefined;
    // The Ps conversion in force, frozen with the decision (handoff block 5).
    const { psModel } = get().portfolioSettings;
    set(
      produce((state: AppStore) => {
        const draft = state.prismProjects.find((p) => p.id === input.projectId);
        if (!draft) return;
        const project = current(draft);
        const gate = reviewGate(project);
        if (gate === null) return;
        const after = decisionOutcome(project, input.decision, returnStage);
        savedProject = editProject(
          state,
          project.id,
          (p) => {
            Object.assign(p, after);
            if (isGoDecision(input.decision) && input.nextGateDate !== undefined) p.nextGateDate = input.nextGateDate;
            // The decision answers a requested review (G-11).
            delete p.gateReviewRequestedAt;
            if (lcaStatus !== undefined) p.lcaStatus = lcaStatus;
          },
          { viaGateDecision: true },
        );
        const settled = savedProject ?? project;
        const now = new Date().toISOString();
        recorded = {
          ...input,
          id: `gr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          gateNumber: gate,
          before: stateOf(project),
          after: stateOf(settled),
          snapshot: gateSnapshot(settled, now, psModel),
          createdAt: now,
          updatedAt: now,
        };
        state.gateReviews.push(recorded);
      }),
    );
    if (recorded) {
      const review = recorded;
      persist((dal) => dal.gateReviews.create(review));
    }
    persistPrismProjectUpdate(savedProject);
    return recorded;
  },

  updateGateReview: (id, patch) => {
    const existing = get().gateReviews.find((r) => r.id === id);
    if (!existing) return;
    const updated: GateReviewRecord = { ...existing, ...patch, updatedAt: new Date().toISOString() };

    set(
      produce((state: GateReviewSlice) => {
        const idx = state.gateReviews.findIndex((r) => r.id === id);
        if (idx !== -1) state.gateReviews[idx] = updated;
      }),
    );
    persist((dal) => dal.gateReviews.update(id, updated));
  },

  deleteGateReview: (id) => {
    const review = get().gateReviews.find((r) => r.id === id);
    if (!review) return false;
    const latest = get()
      .gateReviews.filter((r) => r.projectId === review.projectId)
      .toSorted(byRecorded)
      .at(-1);
    if (latest?.id !== id) return false;

    const { before } = review;
    let savedProject: PrismProject | undefined;
    set(
      produce((state: AppStore) => {
        state.gateReviews = state.gateReviews.filter((r) => r.id !== id);
        if (before) {
          savedProject = editProject(
            state,
            review.projectId,
            (p) => {
              const { nextGateDate, gateReviewRequestedAt, lcaStatus, ...where } = before;
              Object.assign(p, where);
              // Reviews recorded before Undo did not keep the date: leave it.
              if (nextGateDate === null) delete p.nextGateDate;
              else if (nextGateDate !== undefined) p.nextGateDate = nextGateDate;
              if (gateReviewRequestedAt) p.gateReviewRequestedAt = gateReviewRequestedAt;
              // Put back the LCA status only when this review changed it (G-13).
              if (lcaStatus !== undefined && lcaStatus !== review.after?.lcaStatus) {
                if (lcaStatus === null) delete p.lcaStatus;
                else p.lcaStatus = lcaStatus;
              }
            },
            { viaGateDecision: true },
          );
        }
      }),
    );
    persist((dal) => dal.gateReviews.delete(id));
    persistPrismProjectUpdate(savedProject);
    return true;
  },

  markGateConditionMet: (reviewId, conditionId) => {
    const conditions = get().gateReviews.find((r) => r.id === reviewId)?.conditions;
    if (!conditions) return;
    const metAt = new Date().toISOString();
    get().updateGateReview(reviewId, {
      conditions: conditions.map((c) => (c.id === conditionId ? { ...c, metAt } : c)),
    });
  },
});
