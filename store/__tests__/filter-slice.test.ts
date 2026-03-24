import { describe, it, expect, beforeEach } from 'vitest';
import { useStore } from '../index';

describe('filter-slice', () => {
  beforeEach(() => {
    useStore.setState({
      search: '',
      filters: { stage: [], sector: [], priority: [], fundingSource: [], status: [], tier: [] },
      sortField: 'name',
      sortDirection: 'asc',
      viewMode: 'kanban',
    });
  });

  describe('setSearch', () => {
    it('updates search string', () => {
      useStore.getState().setSearch('polymers');
      expect(useStore.getState().search).toBe('polymers');
    });

    it('allows empty search', () => {
      useStore.getState().setSearch('test');
      useStore.getState().setSearch('');
      expect(useStore.getState().search).toBe('');
    });
  });

  describe('toggleFilter', () => {
    it('adds value to filter key', () => {
      useStore.getState().toggleFilter('stage', 'discovery');
      expect(useStore.getState().filters.stage).toContain('discovery');
    });

    it('removes value if already present (toggle off)', () => {
      useStore.getState().toggleFilter('stage', 'discovery');
      useStore.getState().toggleFilter('stage', 'discovery');
      expect(useStore.getState().filters.stage).not.toContain('discovery');
    });

    it('allows multiple values in same filter key', () => {
      useStore.getState().toggleFilter('stage', 'discovery');
      useStore.getState().toggleFilter('stage', 'validation');
      expect(useStore.getState().filters.stage).toHaveLength(2);
      expect(useStore.getState().filters.stage).toContain('discovery');
      expect(useStore.getState().filters.stage).toContain('validation');
    });

    it('preserves other filter keys', () => {
      useStore.getState().toggleFilter('stage', 'discovery');
      useStore.getState().toggleFilter('priority', 'high');
      expect(useStore.getState().filters.stage).toContain('discovery');
      expect(useStore.getState().filters.priority).toContain('high');
    });
  });

  describe('setFilter', () => {
    it('replaces entire array for a key', () => {
      useStore.getState().toggleFilter('stage', 'discovery');
      useStore.getState().toggleFilter('stage', 'validation');
      useStore.getState().setFilter('stage', ['scaling']);
      expect(useStore.getState().filters.stage).toEqual(['scaling']);
    });

    it('allows setting empty array', () => {
      useStore.getState().toggleFilter('stage', 'discovery');
      useStore.getState().setFilter('stage', []);
      expect(useStore.getState().filters.stage).toEqual([]);
    });

    it('does not affect other filter keys', () => {
      useStore.getState().toggleFilter('stage', 'discovery');
      useStore.getState().toggleFilter('priority', 'high');
      useStore.getState().setFilter('stage', ['validation']);
      expect(useStore.getState().filters.stage).toEqual(['validation']);
      expect(useStore.getState().filters.priority).toContain('high');
    });
  });

  describe('clearFilters', () => {
    it('resets search and all filters', () => {
      useStore.getState().setSearch('test query');
      useStore.getState().toggleFilter('stage', 'discovery');
      useStore.getState().toggleFilter('priority', 'high');
      useStore.getState().toggleFilter('fundingSource', 'grant-1');

      useStore.getState().clearFilters();

      expect(useStore.getState().search).toBe('');
      expect(useStore.getState().filters.stage).toEqual([]);
      expect(useStore.getState().filters.priority).toEqual([]);
      expect(useStore.getState().filters.fundingSource).toEqual([]);
    });

    it('preserves sort and view mode', () => {
      useStore.getState().setSort('name', 'desc');
      useStore.getState().setViewMode('grid');
      useStore.getState().toggleFilter('stage', 'discovery');

      useStore.getState().clearFilters();

      expect(useStore.getState().sortField).toBe('name');
      expect(useStore.getState().sortDirection).toBe('desc');
      expect(useStore.getState().viewMode).toBe('grid');
    });
  });

  describe('activeFilterCount', () => {
    it('returns 0 when empty', () => {
      expect(useStore.getState().activeFilterCount()).toBe(0);
    });

    it('counts search as 1 when present', () => {
      useStore.getState().setSearch('polymers');
      expect(useStore.getState().activeFilterCount()).toBe(1);
    });

    it('counts total active filter values across all keys', () => {
      useStore.getState().toggleFilter('stage', 'discovery');
      useStore.getState().toggleFilter('stage', 'validation');
      useStore.getState().toggleFilter('priority', 'high');
      // 2 stage + 1 priority = 3
      expect(useStore.getState().activeFilterCount()).toBe(3);
    });

    it('counts search + filters combined', () => {
      useStore.getState().setSearch('materials');
      useStore.getState().toggleFilter('stage', 'discovery');
      useStore.getState().toggleFilter('priority', 'high');
      // 1 search + 1 stage + 1 priority = 3
      expect(useStore.getState().activeFilterCount()).toBe(3);
    });

    it('updates dynamically as filters change', () => {
      expect(useStore.getState().activeFilterCount()).toBe(0);

      useStore.getState().toggleFilter('stage', 'discovery');
      expect(useStore.getState().activeFilterCount()).toBe(1);

      useStore.getState().toggleFilter('stage', 'discovery');
      expect(useStore.getState().activeFilterCount()).toBe(0);
    });
  });

  describe('setSort', () => {
    it('updates sort field and direction', () => {
      useStore.getState().setSort('created', 'desc');
      expect(useStore.getState().sortField).toBe('created');
      expect(useStore.getState().sortDirection).toBe('desc');
    });

    it('allows toggling direction', () => {
      useStore.getState().setSort('name', 'asc');
      useStore.getState().setSort('name', 'desc');
      expect(useStore.getState().sortDirection).toBe('desc');
    });
  });

  describe('setViewMode', () => {
    it('sets view mode to kanban', () => {
      useStore.getState().setViewMode('kanban');
      expect(useStore.getState().viewMode).toBe('kanban');
    });

    it('sets view mode to grid', () => {
      useStore.getState().setViewMode('grid');
      expect(useStore.getState().viewMode).toBe('grid');
    });

    it('toggles between view modes', () => {
      useStore.getState().setViewMode('kanban');
      expect(useStore.getState().viewMode).toBe('kanban');
      useStore.getState().setViewMode('grid');
      expect(useStore.getState().viewMode).toBe('grid');
    });
  });

  describe('integration tests', () => {
    it('handles complex filter scenario', () => {
      useStore.getState().setSearch('graphite');
      useStore.getState().toggleFilter('stage', 'discovery');
      useStore.getState().toggleFilter('stage', 'validation');
      useStore.getState().toggleFilter('priority', 'critical');
      useStore.getState().toggleFilter('fundingSource', 'epa-grant');
      useStore.getState().setSort('created', 'desc');
      useStore.getState().setViewMode('grid');

      const state = useStore.getState();
      expect(state.search).toBe('graphite');
      expect(state.filters.stage).toHaveLength(2);
      expect(state.filters.priority).toHaveLength(1);
      expect(state.filters.fundingSource).toHaveLength(1);
      expect(state.sortField).toBe('created');
      expect(state.sortDirection).toBe('desc');
      expect(state.viewMode).toBe('grid');
      expect(state.activeFilterCount()).toBe(5); // 1 search + 2 stage + 1 priority + 1 fundingSource
    });

    it('clears only filters while preserving view preferences', () => {
      useStore.getState().setSearch('test');
      useStore.getState().toggleFilter('stage', 'discovery');
      useStore.getState().setSort('priority', 'desc');
      useStore.getState().setViewMode('grid');

      useStore.getState().clearFilters();

      const state = useStore.getState();
      expect(state.search).toBe('');
      expect(state.filters.stage).toEqual([]);
      expect(state.sortField).toBe('priority'); // preserved
      expect(state.sortDirection).toBe('desc'); // preserved
      expect(state.viewMode).toBe('grid'); // preserved
    });
  });
});
