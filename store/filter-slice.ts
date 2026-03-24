import type { StateCreator } from 'zustand';
import type { AppStore } from './index';

export type FilterKey = 'stage' | 'sector' | 'priority' | 'fundingSource' | 'status' | 'tier';

export interface FilterSlice {
  search: string;
  filters: Record<FilterKey, string[]>;
  sortField: string;
  sortDirection: 'asc' | 'desc';
  viewMode: 'kanban' | 'grid';
  setSearch: (query: string) => void;
  toggleFilter: (key: FilterKey, value: string) => void;
  setFilter: (key: FilterKey, values: string[]) => void;
  setSort: (field: string, direction: 'asc' | 'desc') => void;
  setViewMode: (mode: 'kanban' | 'grid') => void;
  clearFilters: () => void;
  activeFilterCount: () => number;
}

const EMPTY_FILTERS: Record<FilterKey, string[]> = {
  stage: [],
  sector: [],
  priority: [],
  fundingSource: [],
  status: [],
  tier: [],
};

export const createFilterSlice: StateCreator<AppStore, [], [], FilterSlice> = (set, get) => ({
  search: '',
  filters: { ...EMPTY_FILTERS },
  sortField: 'name',
  sortDirection: 'asc',
  viewMode: 'grid',

  setSearch: (query) => set({ search: query }),

  toggleFilter: (key, value) =>
    set((state) => {
      const current = state.filters[key];
      const next = current.includes(value)
        ? current.filter((candidate) => candidate !== value)
        : [...current, value];

      return {
        filters: {
          ...state.filters,
          [key]: next,
        },
      };
    }),

  setFilter: (key, values) =>
    set((state) => ({
      filters: {
        ...state.filters,
        [key]: values,
      },
    })),

  setSort: (field, direction) => set({ sortField: field, sortDirection: direction }),
  setViewMode: (mode) => set({ viewMode: mode }),
  clearFilters: () => set({ search: '', filters: { ...EMPTY_FILTERS } }),

  activeFilterCount: () => {
    const state = get();
    return Object.values(state.filters).reduce((count, values) => count + values.length, 0)
      + (state.search.length > 0 ? 1 : 0);
  },
});
