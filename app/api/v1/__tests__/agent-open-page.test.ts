// @vitest-environment node
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { createApiDAL } from '@/composition/data/dal-api';
import { useStore } from '@/composition/store';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { flushQueuedPrismProjectWrites, resetPrismProjectWriteQueueForTests } from '@/modules/projects/state/prism-project-write';

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock('sonner', () => ({ toast }));
vi.mock('@/platform/auth/auth-session', () => ({ getAuthenticatedUser: async () => ({ userId: 'director', name: 'Dana', role: 'director' }) }));

import { GET as getProjects } from '@/app/api/dal/projects/route';
import { PATCH as patchProject } from '@/app/api/dal/projects/[id]/route';
import { GET as getPortfolio } from '@/app/api/dal/portfolio/route';
import { ROBO, callTool, openForAgents, reset, type AgentWorld } from './agent-harness';

// A director has the project open, on the real store and routes, while an agent changes it.
let world: AgentWorld;
const page = () => useStore.getState().prismProjects.find(({ id }) => id === ROBO)!;
const agentSets = async (facts: object) => {
  const { updatedAt: version } = await world.robo();
  expect((await callTool(await world.token('director'), 'update_project', { project: ROBO, version, ...facts })).isError).toBeFalsy();
};

beforeAll(async () => {
  world = await openForAgents();
});
beforeEach(async () => {
  await reset(world);
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const request = new Request(new URL(url, 'http://localhost'), { ...init, keepalive: false });
    if (init?.method === 'PATCH') return patchProject(request, { params: Promise.resolve({ id: url.split('/').pop()! }) });
    return url.endsWith('/portfolio') ? getPortfolio(request) : getProjects(request);
  });
  setDAL(createApiDAL());
  await useStore.getState().loadPrismData();
});
afterEach(() => {
  resetDALForTests();
  resetPrismProjectWriteQueueForTests();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('an edit of another field, not saved yet, stays: the page saves it on top of the agent’s change', async () => {
  await agentSets({ costs: { development: 700_000 } });
  useStore.getState().updateFinancials(ROBO, { validationCost: 800_000 });
  expect(await flushQueuedPrismProjectWrites()).toBe(true);
  for (const { financials } of [page(), await world.robo()]) expect(financials).toMatchObject({ devCost: 700_000, validationCost: 800_000 });
  expect(toast.error).not.toHaveBeenCalled();
});

it('an edit of the same field is refused, and the page says so and shows the agent’s', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  await agentSets({ costs: { development: 700_000 } });
  useStore.getState().updateFinancials(ROBO, { devCost: 650_000 });
  expect(await flushQueuedPrismProjectWrites()).toBe(false);
  for (const { financials } of [page(), await world.robo()]) expect(financials.devCost).toBe(700_000);
  expect(toast.error).toHaveBeenCalledWith(`Someone else changed “${page().name}”, so your change was not saved. Their version is shown.`);
  error.mockRestore();
});
