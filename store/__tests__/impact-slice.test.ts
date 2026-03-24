import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useStore } from '../index';
import { setRepo } from '../repo-ref';
import { makeStubRepo } from './test-helpers';
import type { ImpactEntry } from '@/types/impact';

const BASE_IMPACT: ImpactEntry = {
  id: 'impact-1',
  projectId: 'project-1',
  fundingSourceId: 'fs-1',
  category: 'jobs-created',
  value: 5,
  unit: 'jobs',
  date: '2024-01-15',
  evidenceNote: 'New hires in R&D department',
  reportedBy: 'project-lead',
  federalTarget: 'Economic development',
  createdAt: '2024-01-15T00:00:00.000Z',
  updatedAt: '2024-01-15T00:00:00.000Z',
};

function makeRepo() {
  const store: ImpactEntry[] = [];

  const impactEntries = {
    list: vi.fn(async () => [...store]),
    create: vi.fn(async (input: Omit<ImpactEntry, 'id' | 'createdAt' | 'updatedAt'>) => {
      const entry: ImpactEntry = {
        ...input,
        id: `impact-${Date.now()}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      store.push(entry);
      return entry;
    }),
    update: vi.fn(async (id: string, patch: Partial<ImpactEntry>) => {
      const index = store.findIndex((e) => e.id === id);
      if (index === -1) throw new Error(`Impact ${id} not found`);
      store[index] = { ...store[index], ...patch, updatedAt: new Date().toISOString() };
      return store[index];
    }),
    delete: vi.fn(async (id: string) => {
      const index = store.findIndex((e) => e.id === id);
      if (index !== -1) store.splice(index, 1);
    }),
  };

  return makeStubRepo({ impactEntries });
}

describe('impact-slice', () => {
  beforeEach(() => {
    useStore.setState({ impactEntries: [] });
    setRepo(makeRepo());
  });

  it('initial state is empty array', () => {
    expect(useStore.getState().impactEntries).toEqual([]);
  });

  it('loads impact entries from repo', async () => {
    const repo = makeRepo();
    (repo.impactEntries.list as ReturnType<typeof vi.fn>).mockResolvedValue([BASE_IMPACT]);
    setRepo(repo);

    await useStore.getState().loadImpactEntries();

    expect(useStore.getState().impactEntries).toHaveLength(1);
    expect(useStore.getState().impactEntries[0].category).toBe('jobs-created');
  });

  it('adds an impact entry', async () => {
    const { id, createdAt, updatedAt, ...input } = BASE_IMPACT;
    await useStore.getState().addImpactEntry(input);

    const entries = useStore.getState().impactEntries;
    expect(entries).toHaveLength(1);
    expect(entries[0].value).toBe(5);
    expect(entries[0].id).toBeDefined();
    expect(entries[0].createdAt).toBeDefined();
  });

  it('updates an impact entry', async () => {
    const { id, createdAt, updatedAt, ...input } = BASE_IMPACT;
    await useStore.getState().addImpactEntry(input);

    const entryId = useStore.getState().impactEntries[0].id;
    await useStore.getState().updateImpactEntry(entryId, { value: 10 });

    expect(useStore.getState().impactEntries[0].value).toBe(10);
  });

  it('deletes an impact entry', async () => {
    const { id, createdAt, updatedAt, ...input } = BASE_IMPACT;
    await useStore.getState().addImpactEntry(input);

    const entryId = useStore.getState().impactEntries[0].id;
    await useStore.getState().deleteImpactEntry(entryId);

    expect(useStore.getState().impactEntries).toHaveLength(0);
  });

  describe('derived: rollUpByCategory', () => {
    it('returns empty object when no entries', () => {
      expect(useStore.getState().rollUpByCategory()).toEqual({});
    });

    it('sums values by impact category', async () => {
      const { id, createdAt, updatedAt, ...input } = BASE_IMPACT;
      await useStore.getState().addImpactEntry({ ...input, category: 'jobs-created', value: 5 });
      await useStore.getState().addImpactEntry({ ...input, category: 'jobs-created', value: 3 });
      await useStore.getState().addImpactEntry({ ...input, category: 'patents-filed', value: 2 });

      const rollup = useStore.getState().rollUpByCategory();
      expect(rollup['jobs-created']).toBe(8);
      expect(rollup['patents-filed']).toBe(2);
    });
  });

  describe('derived: rollUpByProject', () => {
    it('returns empty object when no entries', () => {
      expect(useStore.getState().rollUpByProject('project-1')).toEqual({});
    });

    it('sums values by category for specific project only', async () => {
      const { id, createdAt, updatedAt, ...input } = BASE_IMPACT;
      await useStore.getState().addImpactEntry({ ...input, projectId: 'project-1', category: 'jobs-created', value: 5 });
      await useStore.getState().addImpactEntry({ ...input, projectId: 'project-1', category: 'patents-filed', value: 2 });
      await useStore.getState().addImpactEntry({ ...input, projectId: 'project-2', category: 'jobs-created', value: 10 });

      const rollup = useStore.getState().rollUpByProject('project-1');
      expect(rollup['jobs-created']).toBe(5);
      expect(rollup['patents-filed']).toBe(2);
      expect(rollup['capital-invested']).toBeUndefined();
    });

    it('excludes entries from other projects', async () => {
      const { id, createdAt, updatedAt, ...input } = BASE_IMPACT;
      await useStore.getState().addImpactEntry({ ...input, projectId: 'project-2', category: 'jobs-created', value: 10 });

      const rollup = useStore.getState().rollUpByProject('project-1');
      expect(rollup['jobs-created']).toBeUndefined();
    });
  });
});
