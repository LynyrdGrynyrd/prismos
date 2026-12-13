/**
 * Projects' scorecards beside PRISM (S-09). Loads and saves through the DAL only. A save writes one
 * rater into the scorecard for its project, kind and gate, creating the scorecard on its first rater.
 */

import { produce } from 'immer';
import type { StateCreator } from 'zustand';
import type { ScorecardRater, ScorecardRecord } from '@/modules/strategy/model';
import type { AppStore } from '@/composition/store/index';
import type { DataAccessLayer } from '@/composition/data/dal';
import { getDAL, tryGetDAL } from '@/composition/store/dal-provider';
import { dalWriteError } from '@/modules/projects/state';

type Kind = ScorecardRecord['kind'];

export interface ScorecardSlice {
  scorecards: ScorecardRecord[];
  loadScorecards: () => Promise<void>;
  /** Adds the rater, or replaces the one with its id, on the project's scorecard of this kind at this gate. */
  saveScorecardRater: (projectId: string, kind: Kind, gateNumber: number, rater: ScorecardRater) => void;
  /** Removes a rater and their scores from a scorecard. */
  removeScorecardRater: (scorecardId: string, raterId: string) => void;
}

/**
 * Each scorecard's writes, in order: a score saved right after its rater must not reach the database
 * before the create, nor an older whole record land after a newer one. Failures are reported.
 */
const writes = new Map<string, Promise<void>>();
function saveInOrder(scorecardId: string, write: (dal: DataAccessLayer) => Promise<unknown>): void {
  const dal = tryGetDAL();
  if (!dal) return;
  const next = (writes.get(scorecardId) ?? Promise.resolve()).then(() => write(dal)).then(() => undefined, dalWriteError);
  writes.set(scorecardId, next);
}

/** A plain copy of a draft record, still whole once the Immer producer has finished. */
const plainCopy = (record: ScorecardRecord): ScorecardRecord => ({
  ...record,
  raters: record.raters.map((rater) => ({ ...rater, scores: { ...rater.scores } })),
});

export const createScorecardSlice: StateCreator<AppStore, [], [], ScorecardSlice> = (set, get) => ({
  scorecards: [],

  loadScorecards: async () => {
    try {
      set({ scorecards: await getDAL().scorecards.list() });
    } catch (err) {
      console.error('[scorecard-slice] DAL load failed.', err);
      set({ scorecards: [] });
    }
  },

  saveScorecardRater: (projectId, kind, gateNumber, rater) => {
    const now = new Date().toISOString();
    const existing = get().scorecards.find(
      (scorecard) => scorecard.projectId === projectId && scorecard.kind === kind && scorecard.gateNumber === gateNumber,
    );
    if (!existing) {
      const created: ScorecardRecord = {
        id: crypto.randomUUID(),
        projectId,
        kind,
        gateNumber,
        raters: [rater],
        createdAt: now,
        updatedAt: now,
      };
      set((state) => ({ scorecards: [...state.scorecards, created] }));
      saveInOrder(created.id, (dal) => dal.scorecards.create(created));
      return;
    }
    let saved: ScorecardRecord | undefined;
    set(
      produce((state: ScorecardSlice) => {
        const scorecard = state.scorecards.find((candidate) => candidate.id === existing.id);
        if (!scorecard) return;
        const index = scorecard.raters.findIndex((candidate) => candidate.id === rater.id);
        if (index === -1) scorecard.raters.push(rater);
        else scorecard.raters[index] = rater;
        scorecard.updatedAt = now;
        saved = plainCopy(scorecard);
      }),
    );
    if (saved) {
      const record = saved;
      saveInOrder(record.id, (dal) => dal.scorecards.update(record.id, record));
    }
  },

  removeScorecardRater: (scorecardId, raterId) => {
    let saved: ScorecardRecord | undefined;
    set(
      produce((state: ScorecardSlice) => {
        const scorecard = state.scorecards.find((candidate) => candidate.id === scorecardId);
        if (!scorecard) return;
        scorecard.raters = scorecard.raters.filter((rater) => rater.id !== raterId);
        scorecard.updatedAt = new Date().toISOString();
        saved = plainCopy(scorecard);
      }),
    );
    if (saved) {
      const record = saved;
      saveInOrder(record.id, (dal) => dal.scorecards.update(record.id, record));
    }
  },
});
