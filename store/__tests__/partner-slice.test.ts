import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useStore } from '../index';
import { setRepo } from '../repo-ref';
import { makeStubRepo } from './test-helpers';
import type { Partner } from '@/types/portfolio';
import type { Repository } from '@/repo/types';

const BASE_PARTNER: Partner = {
  id: 'partner-1',
  name: 'Acme Polymers',
  type: 'cornerstone',
  projects: ['proj-1'],
  contacts: [{ id: 'c-1', name: 'John Doe', title: 'CEO' }],
};

function makeRepo(overrides?: Partial<Repository>) {
  const store: Partner[] = [];

  const partners = {
    list: vi.fn(async () => [...store]),
    create: vi.fn(async (input: Omit<Partner, 'id'>) => {
      const partner: Partner = {
        ...input,
        id: `partner-${Date.now()}`,
      };
      store.push(partner);
      return partner;
    }),
    update: vi.fn(async (id: string, patch: Partial<Partner>) => {
      const index = store.findIndex((p) => p.id === id);
      if (index === -1) throw new Error(`Partner ${id} not found`);
      store[index] = { ...store[index], ...patch };
      return store[index];
    }),
    delete: vi.fn(async (id: string) => {
      const index = store.findIndex((p) => p.id === id);
      if (index !== -1) store.splice(index, 1);
    }),
  };

  return makeStubRepo({ partners, ...overrides });
}

describe('partner-slice', () => {
  beforeEach(() => {
    useStore.setState({ partners: [] });
    setRepo(makeRepo());
  });

  it('initial state is empty array', () => {
    expect(useStore.getState().partners).toEqual([]);
  });

  it('loads partners from repo', async () => {
    const repo = makeRepo();
    (repo.partners.list as ReturnType<typeof vi.fn>).mockResolvedValue([BASE_PARTNER]);
    setRepo(repo);

    await useStore.getState().loadPartners();

    expect(useStore.getState().partners).toHaveLength(1);
    expect(useStore.getState().partners[0].name).toBe('Acme Polymers');
  });

  it('adds a partner', async () => {
    const { id: _id, ...input } = BASE_PARTNER;
    await useStore.getState().addPartner(input);

    const partners = useStore.getState().partners;
    expect(partners).toHaveLength(1);
    expect(partners[0].name).toBe('Acme Polymers');
    expect(partners[0].id).toBeDefined();
  });

  it('updates a partner', async () => {
    const { id: _id, ...input } = BASE_PARTNER;
    await useStore.getState().addPartner(input);

    const id = useStore.getState().partners[0].id;
    await useStore.getState().updatePartner(id, { name: 'Updated Polymers' });

    expect(useStore.getState().partners[0].name).toBe('Updated Polymers');
  });

  it('deletes a partner', async () => {
    const { id: _id, ...input } = BASE_PARTNER;
    await useStore.getState().addPartner(input);

    const id = useStore.getState().partners[0].id;
    await useStore.getState().deletePartner(id);

    expect(useStore.getState().partners).toHaveLength(0);
  });

  it('does not add a partner when repo fails', async () => {
    const repo = makeRepo();
    (repo.partners.create as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('DB error'));
    setRepo(repo);

    const { id: _id, ...input } = BASE_PARTNER;
    await useStore.getState().addPartner(input);

    expect(useStore.getState().partners).toHaveLength(0);
  });
});
