import type { StateCreator } from 'zustand';
import type { ImpactCategory, ImpactEntry } from '@/types/impact';
import { createEntityCrud } from './create-entity-slice';
import type { AppStore } from './index';

export interface ImpactSlice {
  impactEntries: ImpactEntry[];
  loadImpactEntries: () => Promise<void>;
  addImpactEntry: (entry: Omit<ImpactEntry, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateImpactEntry: (id: string, patch: Partial<ImpactEntry>) => Promise<void>;
  deleteImpactEntry: (id: string) => Promise<void>;
  rollUpByCategory: () => Partial<Record<ImpactCategory, number>>;
  rollUpByProject: (projectId: string) => Partial<Record<ImpactCategory, number>>;
}

function sumByCategory(entries: ImpactEntry[]) {
  return entries.reduce<Partial<Record<ImpactCategory, number>>>((accumulator, entry) => {
    accumulator[entry.category] = (accumulator[entry.category] ?? 0) + entry.value;
    return accumulator;
  }, {});
}

const crud = createEntityCrud<ImpactEntry>('impactEntries', 'impactEntries', 'impact entry');

export const createImpactSlice: StateCreator<AppStore, [], [], ImpactSlice> = (set, get) => {
  const { load, add, update, remove } = crud(set, get);
  return {
    impactEntries: [],
    loadImpactEntries: load,
    addImpactEntry: add,
    updateImpactEntry: update,
    deleteImpactEntry: remove,
    rollUpByCategory: () => sumByCategory(get().impactEntries),
    rollUpByProject: (projectId) => sumByCategory(get().impactEntries.filter((entry) => entry.projectId === projectId)),
  };
};
