/**
 * Projects' scorecards beside PRISM. Loads and saves through the DAL only. A save writes one
 * rater into the scorecard for its project, kind and gate, creating the scorecard on its first rater.
 */

import { produce } from 'immer';
import type { StateCreator } from 'zustand';
import type { ScorecardRater, ScorecardRecord } from '@/modules/strategy/model';
import type { AppStore } from '@/composition/store/index';
import { loadShared, recordWriter, withStored } from '@/composition/store/shared-records';
import { newId } from '@/shared/lib/new-id';

type Kind = ScorecardRecord['kind'];

export interface ScorecardSlice {
  scorecards: ScorecardRecord[];
  loadScorecards: () => Promise<void>;
  /** Adds the rater, or replaces the one with its id, on the project's scorecard of this kind at this gate. */
  saveScorecardRater: (projectId: string, kind: Kind, gateNumber: number, rater: ScorecardRater) => void;
  /** Removes a rater and their scores from a scorecard. */
  removeScorecardRater: (scorecardId: string, raterId: string) => void;
}

/** A plain copy of a draft record, still whole once the Immer producer has finished. */
const plainCopy = (record: ScorecardRecord): ScorecardRecord => ({
  ...record,
  raters: record.raters.map((rater) => ({ ...rater, scores: { ...rater.scores } })),
});

export const createScorecardSlice: StateCreator<AppStore, [], [], ScorecardSlice> = (set, get) => {
  // One scorecard's writes go in order: a score saved right after its rater must not reach the
  // database before the create, nor an older whole record land after a newer one.
  const writer = recordWriter<ScorecardRecord>({
    name: () => 'the scorecard',
    putBack: (id, stored) => set((state) => ({ scorecards: withStored(state.scorecards, id, stored) })),
    reload: () => get().loadScorecards(),
  });

  return {
    scorecards: [],

    loadScorecards: () =>
      loadShared(set, 'scorecards', (dal) => dal.scorecards.list(), (scorecards) => {
        writer.remember(scorecards);
        return { scorecards };
      }),

    saveScorecardRater: (projectId, kind, gateNumber, rater) => {
      const now = new Date().toISOString();
      const existing = get().scorecards.find(
        (scorecard) => scorecard.projectId === projectId && scorecard.kind === kind && scorecard.gateNumber === gateNumber,
      );
      if (!existing) {
        const created: ScorecardRecord = {
          id: newId(),
          projectId,
          kind,
          gateNumber,
          raters: [rater],
          createdAt: now,
          updatedAt: now,
        };
        set((state) => ({ scorecards: [...state.scorecards, created] }));
        void writer.save(created, (dal) => dal.scorecards.create(created));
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
        void writer.save(record, (dal) => dal.scorecards.update(record.id, record));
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
        void writer.save(record, (dal) => dal.scorecards.update(record.id, record));
      }
    },
  };
};
