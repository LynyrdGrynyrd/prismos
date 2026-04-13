/**
 * PrismOS Gate Review Slice — stores GateReviewRecord entries.
 *
 * Persists to localStorage key `prismos-gate-reviews`.
 * Zod safeParse on every hydration; silent recovery to empty array on failure.
 */

import { produce } from 'immer';
import { toast } from 'sonner';
import type { StateCreator } from 'zustand';
import { GateReviewRecordSchema } from '@/types/gate-review';
import type { GateReviewRecord } from '@/types/gate-review';
import type { AppStore } from './index';
import { tryGetDAL, isDALInitialized, isDbModeEnabled } from './dal-provider';

let gateReviewLoadPromise: Promise<void> | null = null;

// ---------------------------------------------------------------------------
// localStorage key
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'prismos-gate-reviews';

// ---------------------------------------------------------------------------
// localStorage helpers
// ---------------------------------------------------------------------------

function loadFromStorage(): GateReviewRecord[] {
  if (isDbModeEnabled()) return [];
  if (typeof window === 'undefined') return [];

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    const records: GateReviewRecord[] = [];
    for (const item of parsed) {
      const result = GateReviewRecordSchema.safeParse(item);
      if (result.success) {
        records.push(result.data);
      } else {
        console.warn('[gate-review-slice] Skipping invalid record on hydration.', result.error.issues);
      }
    }
    return records;
  } catch (error) {
    console.warn('[gate-review-slice] Failed to read from localStorage, using empty array.', error);
    return [];
  }
}

function saveToStorage(records: GateReviewRecord[]): void {
  if (isDbModeEnabled()) return;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch (error) {
    console.error('[gate-review-slice] Failed to write to localStorage.', error);
  }
}

// ---------------------------------------------------------------------------
// Slice interface
// ---------------------------------------------------------------------------

export interface GateReviewSlice {
  /** All persisted gate review records. */
  gateReviews: GateReviewRecord[];
  /** Whether gate review records have been loaded at least once for this app session. */
  isGateReviewsHydrated: boolean;
  /** Load gate reviews from DAL (with localStorage fallback) or localStorage. */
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

export const createGateReviewSlice: StateCreator<AppStore, [], [], GateReviewSlice> = (set) => ({
  gateReviews: [],
  isGateReviewsHydrated: false,

  loadGateReviews: () => {
    if (gateReviewLoadPromise) return gateReviewLoadPromise;

    gateReviewLoadPromise = (async () => {
      if (isDALInitialized()) {
        const dal = tryGetDAL();
        if (!dal) {
          throw new Error('[gate-review-slice] DAL marked initialized but unavailable.');
        }

        try {
          const records = await dal.gateReviews.list();
          set({ gateReviews: records, isGateReviewsHydrated: true });
          return;
        } catch (err) {
          console.error('[gate-review-slice] DAL load failed.', err);
          set({ gateReviews: [], isGateReviewsHydrated: true });
          return;
        }
      }

      set({ gateReviews: loadFromStorage(), isGateReviewsHydrated: true });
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
        saveToStorage(state.gateReviews);
      }),
    );

    if (isDALInitialized()) {
      tryGetDAL()?.gateReviews.create(newRecord).catch(toast.error);
    }
  },

  updateGateReview: (id, patch) => {
    let updated: GateReviewRecord | undefined;

    set(
      produce((state: GateReviewSlice) => {
        const idx = state.gateReviews.findIndex(r => r.id === id);
        if (idx === -1) return;
        state.gateReviews[idx] = {
          ...state.gateReviews[idx]!,
          ...patch,
          updatedAt: new Date().toISOString(),
        };
        updated = state.gateReviews[idx];
        saveToStorage(state.gateReviews);
      }),
    );

    if (isDALInitialized() && updated) {
      tryGetDAL()?.gateReviews.update(id, updated).catch(toast.error);
    }
  },

  deleteGateReview: (id) => {
    set(
      produce((state: GateReviewSlice) => {
        state.gateReviews = state.gateReviews.filter(r => r.id !== id);
        saveToStorage(state.gateReviews);
      }),
    );

    if (isDALInitialized()) {
      tryGetDAL()?.gateReviews.delete(id).catch(toast.error);
    }
  },
});
