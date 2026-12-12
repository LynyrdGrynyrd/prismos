/**
 * Projects' scorecards beside PRISM (S-09). Loads through the DAL only; scoring arrives with the
 * scorecard section (wave B25).
 */

import type { StateCreator } from 'zustand';
import type { ScorecardRecord } from '@/modules/strategy/model';
import type { AppStore } from '@/composition/store/index';
import { getDAL } from '@/composition/store/dal-provider';

export interface ScorecardSlice {
  scorecards: ScorecardRecord[];
  loadScorecards: () => Promise<void>;
}

export const createScorecardSlice: StateCreator<AppStore, [], [], ScorecardSlice> = (set) => ({
  scorecards: [],

  loadScorecards: async () => {
    try {
      set({ scorecards: await getDAL().scorecards.list() });
    } catch (err) {
      console.error('[scorecard-slice] DAL load failed.', err);
      set({ scorecards: [] });
    }
  },
});
