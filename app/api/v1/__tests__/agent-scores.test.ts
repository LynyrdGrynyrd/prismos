// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AGENT_RUNS_MAX } from '@/composition/public-api/agent-writes';
import { DEFAULT_PS_MODEL, PRISM_CRITERIA, PRISM_PROMPT_VERSION, calculateAiJury, calculateAllPrism, toCriterionScores } from '@/modules/prism/model';
import { currentEvaluation, isPrismComplete, type PrismEvaluationModel, type PrismRater } from '@/modules/projects/model';
import type { UserRole } from '@/platform/auth/auth-user';

const session = vi.hoisted(() => ({ user: { userId: 'director', name: 'Dana', role: 'director' } }));
vi.mock('@/platform/auth/auth-session', () => ({ getAuthenticatedUser: async () => session.user }));

import { POST as postScores } from '../projects/[id]/ai-scores/route';
import { GET as getPrompt } from '../projects/[id]/scoring-prompt/route';
import { ROBO, callTool, changes, openForAgents, reset, said, send, status, undo, type AgentWorld } from './agent-harness';

const signIn = (role: UserRole, userId: string = role) => {
  session.user = { userId, name: role, role };
};
const all = (score: number): Record<string, number> => Object.fromEntries(PRISM_CRITERIA.flatMap(({ subFactors }) => subFactors.map(({ id }) => [id, score])));
const RUN = { model: 'Claude Opus 5', promptVersion: PRISM_PROMPT_VERSION, scores: all(9) };

let world: AgentWorld;
let bearer: string;
const robo = () => world.robo();
const evaluation = async () => currentEvaluation(await robo());
const addScores = (more: object = {}, token = bearer) => callTool(token, 'add_ai_scores', { project: ROBO, ...RUN, ...more });

/** The team's card, all sub-factors at 6, by a member who has an account. */
const eva: PrismRater = { id: 'r-eva', name: 'Eva (R&D)', type: 'human', userId: 'evaluator' };
async function scoredByTeam(): Promise<PrismEvaluationModel> {
  const scored = { raters: [eva], raterScores: [{ raterId: eva.id, criterionScores: toCriterionScores(all(6)) }] };
  const at = '2026-12-01T00:00:00.000Z';
  const team: PrismEvaluationModel = { id: 'e1', projectId: ROBO, name: 'Gate 3', mode: 'individual', ...scored, calculations: calculateAllPrism(scored, DEFAULT_PS_MODEL), criteriaVersion: 2, createdAt: at, updatedAt: at };
  await world.dal.projects.update(ROBO, { ...(await robo()), prismEvaluations: [team] });
  return team;
}

beforeAll(async () => {
  world = await openForAgents();
});
beforeEach(async () => {
  await reset(world);
  signIn('director');
  bearer = await world.token('evaluator');
});

describe('the scoring prompt', () => {
  it('is the one people copy, for any token, and tells nothing of the team’s scores', async () => {
    await scoredByTeam();
    const reads = await world.token('viewer', false);
    const answer = (await callTool(reads, 'get_scoring_prompt', { project: ROBO })).structuredContent as unknown as { promptVersion: string; prompt: string };
    expect(answer.promptVersion).toBe(PRISM_PROMPT_VERSION);
    expect(answer.prompt).toContain('Robo-Picker');
    expect(answer.prompt).toContain(`Prompt version: ${PRISM_PROMPT_VERSION}`);
    expect(answer.prompt).not.toMatch(/Eva|1,112,500|60\.0/);
    const rest = await getPrompt(new Request('http://localhost/api/v1/x', { headers: { authorization: `Bearer ${reads}` } }), { params: Promise.resolve({ id: ROBO }) });
    expect(((await rest.json()) as typeof answer).prompt).toBe(answer.prompt);
  });

  it('does not exist for an AI-adoption project, which SPARK scores', async () => {
    await world.dal.projects.update(ROBO, { ...(await robo()), trackType: 'ai-adoption', processVariant: 'rapid' });
    const words = `“${(await robo()).name}” is an AI-adoption project. SPARK scores it, not PRISM.`;
    expect(await said(callTool(bearer, 'get_scoring_prompt', { project: ROBO }))).toEqual([true, words]);
    expect(await said(addScores())).toEqual([true, words]);
    expect(await changes()).toEqual([]);
  });
});

describe('scores an agent sends', () => {
  it('make an AI run beside the people’s cards, and move neither the team’s score nor its chance of success', async () => {
    const team = await scoredByTeam();
    const said = { reasoning: { PA1: 'No rival grips mixed packages.' }, bearCase: 'It never sells.', factorSd: { PA: 1.5 }, totalSd: 6 };
    const { structuredContent } = await addScores(said);
    expect(structuredContent).toMatchObject({ repeated: false, changed: [{ field: 'aiRun', after: { name: 'Claude Opus 5 run 1', scores: { PA1: 9 } } }], project: { prismScore: 60 } });

    const after = (await evaluation())!;
    expect(after.raters).toMatchObject([eva, { type: 'ai-generated', name: 'Claude Opus 5 run 1', model: 'Claude Opus 5', userId: 'evaluator', aiRun: { source: 'agent', promptId: null, promptVersion: PRISM_PROMPT_VERSION, output: said } }]);
    // Eva's card keeps the name it had, though her account has another.
    expect(after.raters[0]).toEqual(eva);
    expect(after.calculations).toEqual(team.calculations);
    expect(isPrismComplete(after.calculations) && after.calculations.totalScore).toBeCloseTo(60);
    // It has its vote in the AI jury, which only compares.
    expect(calculateAiJury(after, DEFAULT_PS_MODEL).votes).toMatchObject([{ model: 'Claude Opus 5', total: expect.closeTo(90) }]);

    expect((await addScores(said)).structuredContent).toMatchObject({ repeated: true });
    await addScores({ model: 'claude opus 5', scores: all(5) });
    expect((await evaluation())!.raters.map(({ name }) => name)).toEqual([eva.name, 'Claude Opus 5 run 1', 'claude opus 5 run 2']);
    expect((await evaluation())!.calculations).toEqual(team.calculations);
  });

  it('change nothing else of the project, from a director’s token either', async () => {
    await scoredByTeam();
    const before = await robo();
    expect((await addScores({}, await world.token('director'))).isError).toBeFalsy();
    const after = await robo();
    expect({ ...after, prismEvaluations: [], updatedAt: '' }).toEqual({ ...before, prismEvaluations: [], updatedAt: '' });
    expect(Date.parse(after.updatedAt)).toBeGreaterThan(Date.parse(before.updatedAt));
    expect(after.prismEvaluations[0]!.raters[0]).toEqual(eva);
  });

  it('make the first evaluation of a project nobody has scored, which stays without a score', async () => {
    await world.dal.projects.update(ROBO, { ...(await robo()), prismEvaluations: [] });
    const { structuredContent } = await addScores();
    expect(structuredContent.project).toMatchObject({ prismScore: null, psPrismEstimate: null });
    expect(await evaluation()).toMatchObject({ raters: [{ type: 'ai-generated' }], calculations: { totalScore: null, ps: null, scoredCriteria: 0 } });
    // Undo takes the evaluation with it.
    expect(await undo(structuredContent.changeId)).toEqual([200, []]);
    expect((await robo()).prismEvaluations).toEqual([]);
  });

  it('are refused when any is missing or out of range, the wording is old, or it states a result', async () => {
    const before = await robo();
    const { PA1: _pa1, ...nineteen } = RUN.scores;
    const score = 'Give each of the 20 sub-factors a score from 0 to 10';
    const cases: [object, string | RegExp][] = [
      [{ scores: nineteen }, `scores.PA1: ${score}`],
      [{ scores: { ...RUN.scores, EF2: 11 } }, `scores.EF2: ${score}`],
      [{ scores: { ...RUN.scores, EF2: null } }, `scores.EF2: ${score}`],
      [{ scores: { ...RUN.scores, ZZ1: 5 } }, /^scores: .*"ZZ1"/],
      [{ promptVersion: 'prism-score/1' }, 'promptVersion: Call get_scoring_prompt first and score by it: it gives the promptVersion to send'],
      [{ totalScore: 90, ps: 80 }, /"totalScore", "ps"/],
      [{ reasoning: { ZZ1: 'x' } }, /^reasoning/],
      [{ model: ' ' }, /^model: /],
    ];
    for (const [change, words] of cases) {
      const answer = await status(send(postScores, bearer, { ...RUN, ...change }));
      expect(answer, JSON.stringify(change).slice(0, 80)).toEqual([400, typeof words === 'string' ? words : expect.stringMatching(words)]);
    }
    expect((await addScores({ scores: nineteen })).isError).toBe(true);
    expect(await robo()).toEqual(before);
  });

  it('are refused from a viewer', async () => {
    expect(await status(send(postScores, await world.token('viewer'), RUN))).toEqual([403, 'The member who made this token may not add scores, which takes an evaluator or a director.']);
    expect(await status(send(postScores, bearer, RUN))).toEqual([201, undefined]);
  });

  it(`stop at ${AGENT_RUNS_MAX} runs of agents on one project; a run a person pasted does not count`, async () => {
    const pasted: PrismRater = { id: 'p', name: 'Pasted', type: 'ai-generated', model: 'Gemini', userId: 'evaluator', aiRun: { source: 'paste', promptId: null, promptVersion: null, pastedAt: '2026-12-01T00:00:00.000Z' } };
    const team = await scoredByTeam();
    await world.dal.projects.update(ROBO, { ...(await robo()), prismEvaluations: [{ ...team, raters: [...team.raters, pasted] }] });
    for (let n = 0; n < AGENT_RUNS_MAX; n += 1) expect((await addScores({ totalSd: n })).isError).toBeFalsy();
    const refused = `“${(await robo()).name}” holds ${AGENT_RUNS_MAX} runs from agents, the most there may be. A person can remove one on its PRISM page.`;
    expect(await status(send(postScores, bearer, { ...RUN, totalSd: 50 }))).toEqual([409, refused]);
    expect((await evaluation())!.raters).toHaveLength(AGENT_RUNS_MAX + 2);
  });
});

describe('Undo of an agent’s scores', () => {
  it('is for the member whose agent it was, and for a director; not for another evaluator', async () => {
    const team = await scoredByTeam();
    const first = (await addScores()).structuredContent.changeId;
    const second = (await addScores({ scores: all(3) })).structuredContent.changeId;
    const mayUndo = async () => (await changes(`?record=${ROBO}`)).map((change) => change.mayUndo);

    signIn('evaluator', 'someone-else');
    expect(await mayUndo()).toEqual([false, false]);
    expect((await undo(first))[0]).toBe(403);
    // Nor for its own member once their role no longer scores.
    signIn('viewer', 'evaluator');
    expect((await undo(first))[0]).toBe(403);

    signIn('evaluator');
    expect(await mayUndo()).toEqual([true, true]);
    expect(await undo(first)).toEqual([200, []]);
    signIn('director');
    expect(await undo(second)).toEqual([200, []]);
    expect(await evaluation()).toEqual({ ...team, updatedAt: expect.any(String) });
  });

  it('leaves a run somebody has already removed, and every other run and card', async () => {
    await scoredByTeam();
    const { changeId } = (await addScores()).structuredContent;
    await addScores({ model: 'Gemini' });
    const project = await robo();
    const [now] = project.prismEvaluations;
    const kept = { ...now!, raters: now!.raters.filter(({ model }) => model !== RUN.model) };
    await world.dal.projects.update(ROBO, { ...project, prismEvaluations: [kept] });
    expect((await undo(changeId))[0]).toBe(200);
    expect((await evaluation())!.raters.map(({ name }) => name)).toEqual([eva.name, 'Gemini run 1']);
  });
});
