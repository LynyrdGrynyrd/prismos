import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useStore } from '../index';
import { setRepo } from '../repo-ref';
import { makeStubRepo } from './test-helpers';
import type { GateDecision } from '@/types/gate-decision';
import type { Repository } from '@/repo/types';

const BASE_DECISION: GateDecision = {
  id: 'gate-1',
  projectId: 'proj-1',
  gateId: 'gate-ideation',
  date: '2024-03-15',
  decision: 'advance',
  rationale: 'Project shows strong market potential',
  decidedBy: 'john@example.com',
};

function makeRepo(overrides?: Partial<Repository>) {
  const store: GateDecision[] = [];

  const gateDecisions = {
    list: vi.fn(async () => [...store]),
    create: vi.fn(async (input: Omit<GateDecision, 'id'>) => {
      const decision: GateDecision = {
        ...input,
        id: `gate-${Date.now()}`,
      };
      store.push(decision);
      return decision;
    }),
    update: vi.fn(async (id: string, patch: Partial<GateDecision>) => {
      const index = store.findIndex((d) => d.id === id);
      if (index === -1) throw new Error(`Gate decision ${id} not found`);
      store[index] = { ...store[index], ...patch };
      return store[index];
    }),
    delete: vi.fn(async (id: string) => {
      const index = store.findIndex((d) => d.id === id);
      if (index !== -1) store.splice(index, 1);
    }),
  };

  return makeStubRepo({ gateDecisions, ...overrides });
}

describe('gate-decision-slice', () => {
  beforeEach(() => {
    useStore.setState({ gateDecisions: [] });
    setRepo(makeRepo());
  });

  it('initial state is empty array', () => {
    expect(useStore.getState().gateDecisions).toEqual([]);
  });

  it('loads gate decisions from repo', async () => {
    const repo = makeRepo();
    (repo.gateDecisions.list as ReturnType<typeof vi.fn>).mockResolvedValue([BASE_DECISION]);
    setRepo(repo);

    await useStore.getState().loadGateDecisions();

    expect(useStore.getState().gateDecisions).toHaveLength(1);
    expect(useStore.getState().gateDecisions[0].decision).toBe('advance');
  });

  it('adds a gate decision', async () => {
    const { id: _id, ...input } = BASE_DECISION;
    await useStore.getState().addGateDecision(input);

    const decisions = useStore.getState().gateDecisions;
    expect(decisions).toHaveLength(1);
    expect(decisions[0].decision).toBe('advance');
    expect(decisions[0].id).toBeDefined();
  });

  it('updates a gate decision', async () => {
    const { id: _id, ...input } = BASE_DECISION;
    await useStore.getState().addGateDecision(input);

    const id = useStore.getState().gateDecisions[0].id;
    await useStore.getState().updateGateDecision(id, { decision: 'hold' });

    expect(useStore.getState().gateDecisions[0].decision).toBe('hold');
  });

  it('deletes a gate decision', async () => {
    const { id: _id, ...input } = BASE_DECISION;
    await useStore.getState().addGateDecision(input);

    const id = useStore.getState().gateDecisions[0].id;
    await useStore.getState().deleteGateDecision(id);

    expect(useStore.getState().gateDecisions).toHaveLength(0);
  });

  it('decisionsForProject filters by projectId', async () => {
    const { id: _id, ...input } = BASE_DECISION;
    await useStore.getState().addGateDecision(input);
    await useStore.getState().addGateDecision({ ...input, projectId: 'proj-2' });

    const filtered = useStore.getState().decisionsForProject('proj-1');

    expect(filtered).toHaveLength(1);
    expect(filtered[0].projectId).toBe('proj-1');
  });

  it('decisionsForProject returns empty when no matches', async () => {
    const { id: _id, ...input } = BASE_DECISION;
    await useStore.getState().addGateDecision(input);

    const filtered = useStore.getState().decisionsForProject('proj-999');

    expect(filtered).toHaveLength(0);
  });

  it('does not add a decision when repo fails', async () => {
    const repo = makeRepo();
    (repo.gateDecisions.create as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('DB error'));
    setRepo(repo);

    const { id: _id, ...input } = BASE_DECISION;
    await useStore.getState().addGateDecision(input);

    expect(useStore.getState().gateDecisions).toHaveLength(0);
  });
});
