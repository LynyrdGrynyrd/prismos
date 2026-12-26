// @vitest-environment node
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { createApiDAL } from '@/composition/data/dal-api';
import { useStore } from '@/composition/store';
import { DEFAULT_PS_MODEL, PRISM_CRITERIA, PRISM_PROMPT_VERSION, calculateAllPrism, toCriterionScores } from '@/modules/prism/model';
import type { PrismEvaluationModel, PrismRater } from '@/modules/projects/model';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { flushQueuedPrismProjectWrites, resetPrismProjectWriteQueueForTests } from '@/modules/projects/state/prism-project-write';

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock('sonner', () => ({ toast }));
vi.mock('@/platform/auth/auth-session', () => ({ getAuthenticatedUser: async () => ({ userId: 'director', name: 'Dana', role: 'director' }) }));

import { GET as getProjects } from '@/app/api/dal/projects/route';
import { PATCH as patchProject } from '@/app/api/dal/projects/[id]/route';
import { GET as getPortfolio } from '@/app/api/dal/portfolio/route';
import { ROBO, callTool, changes, openForAgents, reset, undo, type AgentWorld } from './agent-harness';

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

/** Every sub-factor given one score. */
const all = (score: number) => Object.fromEntries(PRISM_CRITERIA.flatMap(({ subFactors }) => subFactors.map(({ id }) => [id, score])));
const agentScores = async (member: 'director' | 'evaluator' = 'director') =>
  expect((await callTool(await world.token(member), 'add_ai_scores', { project: ROBO, model: 'Claude', promptVersion: PRISM_PROMPT_VERSION, scores: all(9) })).isError).toBeFalsy();
const card = (more: Partial<PrismRater>): PrismRater => ({ id: 'card', name: 'Dana', type: 'human', ...more });
/** Opens the page on a project where this card, if any, has scored every sub-factor 4. */
async function openWith(rater?: PrismRater) {
  const scored = { raters: rater ? [rater] : [], raterScores: rater ? [{ raterId: rater.id, criterionScores: toCriterionScores(all(4)) }] : [] };
  const evaluation: PrismEvaluationModel = {
    id: 'e1', projectId: ROBO, name: 'Initial Evaluation', mode: 'individual', ...scored, calculations: calculateAllPrism(scored, DEFAULT_PS_MODEL), criteriaVersion: 2, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z',
  };
  await world.dal.projects.update(ROBO, { ...(await world.robo()), prismEvaluations: rater ? [evaluation] : [] });
  await useStore.getState().loadPrismData();
}
const given = async (raterId: string) => {
  const evaluation = (await world.robo()).prismEvaluations.at(-1)!;
  return evaluation.raterScores.find((record) => record.raterId === raterId)?.criterionScores[0]?.subFactorScores[0]?.score;
};
const runs = async () => (await world.robo()).prismEvaluations.flatMap(({ raters }) => raters.filter(({ type }) => type === 'ai-generated').map(({ name }) => name));
const scoreByHand = (score: number) => useStore.getState().updatePrismRaterScoresBatch(ROBO, 'e1', 'card', [{ criterionId: 'PA', subFactorId: 'PA1', score }]);

it.each([
  ['on their own card', card({ userId: 'director' })],
  ['on a card from before accounts, which a director goes on with', card({ name: 'Primary Rater' })],
])('a score a director gives %s while their agent adds a run is kept, and so is the run', async (_where, rater) => {
  await openWith(rater);
  await agentScores();
  scoreByHand(8);
  expect(await flushQueuedPrismProjectWrites()).toBe(true);
  expect([await given('card'), await runs()]).toEqual([8, ['Claude run 1']]);
  // And the next one, made on the copy this page still shows.
  scoreByHand(7);
  expect(await flushQueuedPrismProjectWrites()).toBe(true);
  expect([await given('card'), await runs()]).toEqual([7, ['Claude run 1']]);
  expect(toast.error).not.toHaveBeenCalled();
});

it('so is one saved together with a cost', async () => {
  await openWith(card({ userId: 'director' }));
  await agentScores();
  scoreByHand(8);
  useStore.getState().updateFinancials(ROBO, { devCost: 650_000 });
  expect(await flushQueuedPrismProjectWrites()).toBe(true);
  expect([await given('card'), await runs(), (await world.robo()).financials.devCost]).toEqual([8, ['Claude run 1'], 650_000]);
  // The page shows both, and the team's result is the director's alone.
  expect(page().prismEvaluations[0]!.raters.map(({ name }) => name)).toEqual(['Dana', 'Claude run 1']);
  expect((await world.robo()).prismEvaluations[0]!.calculations).toEqual(calculateAllPrism((await world.robo()).prismEvaluations[0]!, DEFAULT_PS_MODEL));
});

it.each([
  ['their own agent’s, with a score', 'director', () => scoreByHand(8), 8],
  ['their own agent’s, with a score and a cost', 'director', () => { scoreByHand(8); useStore.getState().updateFinancials(ROBO, { devCost: 650_000 }); }, 8],
  ['their own agent’s, with a cost', 'director', () => useStore.getState().updateFinancials(ROBO, { devCost: 650_000 }), 4],
  ['a colleague’s agent’s, with a score', 'evaluator', () => scoreByHand(8), 8],
  ['a colleague’s agent’s, with a score and a cost', 'evaluator', () => { scoreByHand(8); useStore.getState().updateFinancials(ROBO, { devCost: 650_000 }); }, 8],
] as const)('a run that Undo took out stays out when a director’s page that still shows it saves: %s', async (_what, member, act, score) => {
  await openWith(card({ userId: 'director' }));
  await agentScores(member);
  await useStore.getState().loadPrismData();
  expect(page().prismEvaluations[0]!.raters).toHaveLength(2);
  const [made] = await changes();
  expect(await undo(made!.id)).toEqual([200, []]);

  act();
  expect(await flushQueuedPrismProjectWrites()).toBe(true);
  expect([await given('card'), await runs()]).toEqual([score, []]);
  expect(toast.error).not.toHaveBeenCalled();
});

it('and so when the evaluation went with the run that made it', async () => {
  await openWith();
  await agentScores('evaluator');
  await useStore.getState().loadPrismData();
  await undo((await changes())[0]!.id);
  const [shown] = page().prismEvaluations;
  useStore.getState().addPrismRaterWithScores(ROBO, shown!.id, card({ userId: 'director' }), { raterId: 'card', criterionScores: toCriterionScores(all(6)) });
  useStore.getState().updateFinancials(ROBO, { devCost: 650_000 });
  expect(await flushQueuedPrismProjectWrites()).toBe(true);
  expect([await given('card'), await runs(), (await world.robo()).financials.devCost]).toEqual([6, [], 650_000]);
});

it('a first score saved with a cost keeps the run that made an evaluation of its own meanwhile', async () => {
  await openWith();
  await agentScores('evaluator');
  const own = { ...(await world.robo()).prismEvaluations[0]!, id: 'e1', raters: [card({ userId: 'director' })], raterScores: [] };
  useStore.getState().createEvaluation(ROBO, own);
  scoreByHand(6);
  useStore.getState().updateFinancials(ROBO, { devCost: 650_000 });
  expect(await flushQueuedPrismProjectWrites()).toBe(true);
  expect([await given('card'), await runs(), (await world.robo()).prismEvaluations.length]).toEqual([6, ['Claude run 1'], 1]);
});

it('two people’s scores on one card still clash', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  await openWith(card({ name: 'Primary Rater' }));
  await agentScores();
  const stored = await world.robo();
  const [evaluation] = stored.prismEvaluations;
  await world.dal.projects.update(ROBO, {
    ...stored,
    updatedAt: new Date(Date.parse(stored.updatedAt) + 1).toISOString(),
    prismEvaluations: [{ ...evaluation!, raterScores: evaluation!.raterScores.map((record) => (record.raterId === 'card' ? { ...record, criterionScores: toCriterionScores(all(1)) } : record)) }],
  });
  scoreByHand(8);
  expect(await flushQueuedPrismProjectWrites()).toBe(false);
  expect(await given('card')).toBe(1);
  error.mockRestore();
});

it('the run makes the first evaluation, and a person’s first score then joins it', async () => {
  await openWith();
  await agentScores();
  const [made] = (await world.robo()).prismEvaluations;
  expect(made!.calculations).toMatchObject({ totalScore: null, ps: null, scoredCriteria: 0 });
  // The page has not seen it: its own first evaluation has another id.
  const first: PrismEvaluationModel = { ...made!, id: 'e1', raters: [card({ userId: 'director' })], raterScores: [] };
  useStore.getState().createEvaluation(ROBO, first);
  scoreByHand(6);
  expect(await flushQueuedPrismProjectWrites()).toBe(true);
  const { prismEvaluations } = await world.robo();
  expect(prismEvaluations.map(({ id, raters }) => [id, raters.map(({ type }) => type)])).toEqual([[made!.id, ['ai-generated', 'human']]]);
  expect(await given('card')).toBe(6);
});
