/**
 * PrismOS Gate Review Slice — stores GateReviewRecord entries.
 *
 * Loads and saves through the DAL only (see `persist` in prism-project-write.ts).
 */

import { produce } from 'immer';
import type { StateCreator } from 'zustand';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import type { AppStore } from '@/composition/store/index';
import { getDAL } from '@/composition/store/dal-provider';
import { persist } from '@/modules/projects/state';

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
  /** Add a new gate review record. Generates id and timestamps. */
  addGateReview: (record: Omit<GateReviewRecord, 'id' | 'createdAt' | 'updatedAt'>) => void;
  /** Partially update an existing gate review by id. */
  updateGateReview: (id: string, patch: Partial<Omit<GateReviewRecord, 'id' | 'createdAt'>>) => void;
  /** Delete a gate review by id. */
  deleteGateReview: (id: string) => void;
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

  addGateReview: (record) => {
    const now = new Date().toISOString();
    const newRecord: GateReviewRecord = {
      ...record,
      id: `gr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      createdAt: now,
      updatedAt: now,
    };

    set(
      produce((state: GateReviewSlice) => {
        state.gateReviews.push(newRecord);
      }),
    );
    persist((dal) => dal.gateReviews.create(newRecord));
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
    set(
      produce((state: GateReviewSlice) => {
        state.gateReviews = state.gateReviews.filter((r) => r.id !== id);
      }),
    );
    persist((dal) => dal.gateReviews.delete(id));
  },
});
