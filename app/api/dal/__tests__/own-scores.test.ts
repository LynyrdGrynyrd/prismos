// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEMO_PORTFOLIO } from '@/composition/demo/demo-portfolio';
import { BASE_VERSION_HEADER } from '@/composition/data/api/base-version';
import type { ServerDAL } from '@/composition/data/dal-server';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { Db } from '@/db/client';
import { projects as projectsTable } from '@/db/schema';
import { calculateAllPrism, DEFAULT_PS_MODEL, PRISM_CRITERIA } from '@/modules/prism/model';
import { settleProject, type PrismEvaluationModel, type PrismProject, type PrismRater } from '@/modules/projects/model';
import type { ScorecardRater, ScorecardRecord } from '@/modules/strategy/model';
import type { UserRole } from '@/platform/auth/permissions';
import { call, openRouteDatabase } from './route-database';

// An evaluator changes their own scores and nothing else, and people who score at once all keep theirs.
const session = vi.hoisted(() => ({ user: { userId: '', name: '', role: '' } }));
vi.mock('@/platform/auth/auth-session', () => ({ getAuthenticatedUser: async () => session.user }));

import { PATCH as patchProject } from '@/app/api/dal/projects/[id]/route';
import { POST as postScorecard } from '@/app/api/dal/scorecards/route';
import { DELETE as deleteScorecard, PATCH as patchScorecard } from '@/app/api/dal/scorecards/[id]/route';

const NAMES = { eve: 'Eve Evaluator', max: 'Max Evaluator', dana: 'Dana Director', vic: 'Vic Viewer', devon: 'Devon Director' };
const ROLES: Record<keyof typeof NAMES, UserRole> = { eve: 'evaluator', max: 'evaluator', dana: 'director', vic: 'viewer', devon: 'director' };
function signIn(userId: keyof typeof NAMES) {
  session.user = { userId, name: NAMES[userId], role: ROLES[userId] };
}

const V1 = '2026-12-01T00:00:00.000Z';

/** A rater who gave every sub-factor the same score. */
const scores = (raterId: string, score: number) => ({
  raterId,
  criterionScores: PRISM_CRITERIA.map((criterion) => ({
    criterionId: criterion.id,
    subFactorScores: criterion.subFactors.map((subFactor) => ({ subFactorId: subFactor.id, score })),
  })),
});

function evaluation(entries: [PrismRater, number][], more: Partial<PrismEvaluationModel> = {}): PrismEvaluationModel {
  const raters = entries.map(([rater]) => rater);
  const raterScores = entries.map(([rater, score]) => scores(rater.id, score));
  return {
    id: 'e1', projectId: 'p1', name: 'Initial Evaluation', mode: 'individual', raters, raterScores,
    calculations: calculateAllPrism({ raters, raterScores }, DEFAULT_PS_MODEL), criteriaVersion: 2, createdAt: V1, updatedAt: V1, ...more,
  };
}

const unowned: PrismRater = { id: 'r0', name: 'Primary Rater', type: 'human' };
const dana: PrismRater = { id: 'r-dana', name: NAMES.dana, type: 'human', userId: 'dana' };
const eve: PrismRater = { id: 'r-eve', name: NAMES.eve, type: 'human', userId: 'eve' };
const devon: PrismRater = { id: 'r-devon', name: 'Devon Director', type: 'human', userId: 'devon' };
const max: PrismRater = { id: 'r-max', name: NAMES.max, type: 'human', userId: 'max' };
const eveRun: PrismRater = { id: 'ai-1', name: 'Claude run 1', type: 'ai-generated', model: 'Claude', userId: 'eve' };

let db: Db;
let dal: ServerDAL;

beforeAll(async () => {
  ({ db, dal } = await openRouteDatabase());
});

beforeEach(async () => {
  await db.delete(projectsTable);
});

async function store(...evaluations: PrismEvaluationModel[]): Promise<PrismProject> {
  await dal.projects.create(makeProject({ id: 'p1', updatedAt: V1, prismEvaluations: evaluations }));
  return stored();
}
async function stored(): Promise<PrismProject> {
  const project = await dal.projects.get('p1');
  if (!project) throw new Error('No project');
  return project;
}
/** A save of the project as a browser sends it: the copy it holds, edited, from the version it read. */
function save(copy: PrismProject, evaluations: PrismEvaluationModel[], { at = '2026-12-02T00:00:00.000Z', ...edit }: Partial<PrismProject> & { at?: string } = {}) {
  return call(patchProject, 'PATCH', 'projects/p1', {
    body: { ...copy, prismEvaluations: evaluations, updatedAt: at, ...edit },
    headers: { [BASE_VERSION_HEADER]: copy.updatedAt },
  });
}
const entries = (project: PrismProject) =>
  project.prismEvaluations.at(-1)?.raters.map((rater) => [
    rater.id,
    project.prismEvaluations.at(-1)?.raterScores.find((record) => record.raterId === rater.id)?.criterionScores[0]?.subFactorScores[0]?.score,
  ]);

describe("an evaluator's save of a project", () => {
  it("makes the project's first evaluation with their scores, under their account's name, and works the results out here", async () => {
    signIn('eve');
    const copy = await store();
    const { userId: _userId, ...unstamped } = eve;
    const forged = { mainScores: {}, scoredCriteria: 7, totalScore: 99, ps: 99, psModel: 'linear' } as const;

    expect((await save(copy, [evaluation([[{ ...unstamped, name: 'Someone Else' }, 6]], { calculations: forged })])).status).toBe(200);

    const [made] = (await stored()).prismEvaluations;
    expect(made?.raters).toEqual([eve]);
    expect(made?.calculations.totalScore).toBeCloseTo(60);
    expect(made?.calculations.psModel).toBe('lookup');
  });

  it('works the results out with the portfolio\'s own Ps model', async () => {
    signIn('eve');
    await dal.portfolio.upsert({ ...DEMO_PORTFOLIO, settings: { ...DEMO_PORTFOLIO.settings, psModel: { type: 'linear', linear: { slope: 1, intercept: 1 } } } });
    const copy = await store();
    await save(copy, [evaluation([[eve, 6]])]);
    expect((await stored()).prismEvaluations[0]?.calculations).toMatchObject({ psModel: 'linear' });
    expect((await stored()).prismEvaluations[0]?.calculations.ps).toBeCloseTo(61);
    await dal.portfolio.upsert({ ...DEMO_PORTFOLIO, settings: { ...DEMO_PORTFOLIO.settings, psModel: DEFAULT_PS_MODEL } });
  });

  it('adds their entry beside the others, then changes it, each time from the copy they hold', async () => {
    signIn('eve');
    const copy = await store(evaluation([[dana, 4]]));
    expect((await save(copy, [evaluation([[dana, 4], [eve, 8]])])).status).toBe(200);
    expect(entries(await stored())).toEqual([['r-dana', 4], ['r-eve', 8]]);
    expect((await stored()).prismEvaluations[0]?.calculations.totalScore).toBeCloseTo(60);

    // Their browser takes the version it sent as the stored one.
    const mine = { ...copy, updatedAt: '2026-12-02T00:00:00.000Z' };
    expect((await save(mine, [evaluation([[dana, 4], [eve, 6]])], { at: '2026-12-02T00:00:09.000Z' })).status).toBe(200);
    expect(entries(await stored())).toEqual([['r-dana', 4], ['r-eve', 6]]);
    // Read as made from the stored copy, so it is still held to that copy.
    expect((await stored()).updatedAt).toBe('2026-12-02T00:00:09.000Z');
  });

  it('adds an AI run they pasted, as theirs, without a vote', async () => {
    signIn('eve');
    const copy = await store(evaluation([[eve, 4]]));
    const { userId: _userId, ...unstamped } = eveRun;
    expect((await save(copy, [evaluation([[eve, 4], [unstamped, 9]])])).status).toBe(200);
    expect((await stored()).prismEvaluations[0]?.raters).toEqual([eve, eveRun]);
    expect((await stored()).prismEvaluations[0]?.calculations.totalScore).toBeCloseTo(40);
  });

  const full = () => evaluation([[unowned, 5], [dana, 4], [eve, 8], [eveRun, 7]], { prompts: [{ id: 'q1', kind: 'prism-score', version: 'v', text: 't', copiedAt: V1 }] });
  const changed: [string, (saved: PrismEvaluationModel) => PrismEvaluationModel[], Partial<PrismProject>?][] = [
    ["another member's scores", (e) => [{ ...e, raterScores: [scores('r0', 5), scores('r-dana', 10), scores('r-eve', 8), scores('ai-1', 7)] }]],
    ['the scores of a rater nobody owns', (e) => [{ ...e, raterScores: [scores('r0', 10), scores('r-dana', 4), scores('r-eve', 8), scores('ai-1', 7)] }]],
    ["another member's name", (e) => [{ ...e, raters: e.raters.map((r) => (r.id === 'r-dana' ? { ...r, name: 'Nobody' } : r)) }]],
    ['whose an entry is', (e) => [{ ...e, raters: e.raters.map((r) => (r.id === 'r-dana' ? { ...r, userId: 'eve' } : r)) }]],
    ['an entry in another name', (e) => [{ ...e, raters: [...e.raters, max], raterScores: [...e.raterScores, scores('r-max', 1)] }]],
    ['a second vote', (e) => [{ ...e, raters: [...e.raters, { ...eve, id: 'r-eve-2' }], raterScores: [...e.raterScores, scores('r-eve-2', 10)] }]],
    ['an AI run made a vote', (e) => [{ ...e, raters: e.raters.map((r) => (r.id === 'ai-1' ? { ...r, type: 'human' as const } : r)) }]],
    ['scores under no rater', (e) => [{ ...e, raterScores: [...e.raterScores, scores('ghost', 1)] }]],
    ["another member's entry taken out", (e) => [{ ...e, raters: e.raters.filter((r) => r.id !== 'r-dana'), raterScores: e.raterScores.filter((s) => s.raterId !== 'r-dana') }]],
    ['their own entry taken out', (e) => [{ ...e, raters: e.raters.filter((r) => r.id !== 'r-eve'), raterScores: e.raterScores.filter((s) => s.raterId !== 'r-eve') }]],
    ['the evaluation deleted', () => []],
    ['a second evaluation over it', (e) => [e, { ...evaluation([[eve, 10]]), id: 'e2' }]],
    ['the kept prompts', ({ prompts: _prompts, ...e }) => [e]],
    ["the evaluation's name", (e) => [{ ...e, name: 'Renamed' }]],
    ["the project's name", (e) => [e], { name: 'Renamed' }],
    ["the project's costs", (e) => [e], { financials: { ...makeProject().financials, devCost: 1 } }],
    ['the scores under their own and another change with it', (e) => [{ ...e, raterScores: e.raterScores.map((s) => (s.raterId === 'r-eve' ? scores('r-eve', 1) : s)) }], { status: 'killed' }],
  ];

  it.each(changed)('is refused when it changes %s', async (_what, change, edit) => {
    signIn('eve');
    const copy = await store(full());
    const response = await save(copy, change(copy.prismEvaluations[0]!), edit);
    expect(response.status).toBe(403);
    expect(await stored()).toEqual(copy);
  });

  it.each(changed)('from an older copy leaves as stored: %s', async (_what, change, edit) => {
    signIn('eve');
    const copy = await store(full());
    await dal.projects.update('p1', { ...copy, description: 'Edited since', updatedAt: '2026-12-01T12:00:00.000Z' });
    const now = await stored();
    await save(copy, change(copy.prismEvaluations[0]!), edit);

    const after = await stored();
    expect({ ...after, prismEvaluations: [], updatedAt: '' }).toEqual({ ...now, prismEvaluations: [], updatedAt: '' });
    expect(after.prismEvaluations).toHaveLength(1);
    const others = (project: PrismProject) => entries(project)?.filter(([id]) => id === 'r0' || id === 'r-dana');
    expect(others(after)).toEqual(others(now));
    // One vote each, whatever was sent.
    expect(after.prismEvaluations[0]?.raters.filter((r) => r.type === 'human').map((r) => r.userId)).toEqual([undefined, 'dana', 'eve']);
  });

  it('needs the version it was made from', async () => {
    signIn('eve');
    const copy = await store();
    expect((await call(patchProject, 'PATCH', 'projects/p1', { body: { ...copy, prismEvaluations: [evaluation([[eve, 6]])] } })).status).toBe(428);
  });

  it('does not carry a time from the future', async () => {
    signIn('eve');
    const copy = await store();
    await save(copy, [evaluation([[eve, 6]])], { at: '9999-01-01T00:00:00.000Z' });
    expect(Date.parse((await stored()).updatedAt)).toBeLessThanOrEqual(Date.now());
  });
});

// A page's first edit of a project writes the gate and the ECV of a Monte Carlo summary from an older version into it.
it.each([['eve', true], ['eve', false], ['dana', false]] as const)('takes the scores of %s on a project with an older Monte Carlo summary, made from the stored copy: %s', async (who, isFresh) => {
  signIn(who);
  const rater = { eve, dana }[who];
  const range = { type: 'uniform' as const, min: 0.4, max: 0.6 };
  const monteCarlo = { config: { iterations: 100, pcDistribution: range, pdDistribution: range, pvDistribution: range }, gateNumber: 3, p10: 1, p50: 2, p90: 3, mean: 2, probabilityPositive: 0.5, computedAt: V1 };
  const project = makeProject({ id: 'p1', updatedAt: V1, prismEvaluations: [evaluation([[rater, 4]])] });
  await dal.projects.create({ ...project, financials: { ...project.financials, monteCarlo } });
  const copy = await stored();
  if (!isFresh) await dal.projects.update('p1', { ...copy, updatedAt: '2026-12-01T12:00:00.000Z' });
  const sent = settleProject({ ...copy, prismEvaluations: [evaluation([[rater, 8]])] }, copy, '2026-12-02T00:00:00.000Z');
  expect(sent.financials.monteCarlo).not.toEqual(copy.financials.monteCarlo);
  expect((await save(copy, sent.prismEvaluations, sent)).status).toBe(200);
  expect(entries(await stored())).toEqual([[rater.id, 8]]);
});

describe('people who score one project at once', () => {
  it('both keep their first scores, in one evaluation', async () => {
    const copy = await store();
    signIn('eve');
    expect((await save(copy, [evaluation([[eve, 8]], { id: 'from-eve' })])).status).toBe(200);
    signIn('max');
    expect((await save(copy, [evaluation([[max, 4]], { id: 'from-max' })])).status).toBe(200);

    expect((await stored()).prismEvaluations.map((e) => e.id)).toEqual(['from-eve']);
    expect(entries(await stored())).toEqual([['r-eve', 8], ['r-max', 4]]);
    expect((await stored()).prismEvaluations[0]?.calculations.totalScore).toBeCloseTo(60);
  });

  it('keep every score of five each, saved together', async () => {
    const copy = await store(evaluation([[eve, 1], [max, 1]]));
    const versions = { eve: copy.updatedAt, max: copy.updatedAt };
    const statuses: number[] = [];
    for (let n = 2; n <= 6; n += 1) {
      const both = (['eve', 'max'] as const).map((who) => {
        signIn(who);
        const at = new Date(Date.parse('2026-12-02T00:00:00.000Z') + n * 1000 + (who === 'max' ? 7 : 0)).toISOString();
        // Each browser holds its own new score and the other's first one.
        const sent = who === 'eve' ? evaluation([[eve, n], [max, 1]]) : evaluation([[eve, 1], [max, n + 1]]);
        const response = save({ ...copy, updatedAt: versions[who] }, [sent], { at });
        versions[who] = at;
        return response;
      });
      statuses.push(...(await Promise.all(both)).map((response) => response.status));
      expect(entries(await stored())).toEqual([['r-eve', n], ['r-max', n + 1]]);
    }
    expect(new Set(statuses)).toEqual(new Set([200]));
  });

  it("a director's scores land beside an evaluator's too", async () => {
    const copy = await store(evaluation([[dana, 4], [eve, 1]]));
    signIn('eve');
    await save(copy, [evaluation([[dana, 4], [eve, 9]])]);
    signIn('dana');
    expect((await save(copy, [evaluation([[dana, 5], [eve, 1]])], { at: '2026-12-02T00:00:01.000Z' })).status).toBe(200);
    expect(entries(await stored())).toEqual([['r-dana', 5], ['r-eve', 9]]);
  });

  // The page of a director still open when a colleague gave a first score lost every score after it.
  it("a director's scores land beside a card someone else started since", async () => {
    const copy = await store(evaluation([[dana, 4]]));
    signIn('eve');
    await save(copy, [evaluation([[dana, 4], [eve, 9]])]);
    signIn('dana');
    expect((await save(copy, [evaluation([[dana, 5]])], { at: '2026-12-02T00:00:01.000Z' })).status).toBe(200);
    expect(entries(await stored())).toEqual([['r-dana', 5], ['r-eve', 9]]);
  });

  it("two directors' first scores share the evaluation the first one made", async () => {
    const copy = await store();
    signIn('devon');
    expect((await save(copy, [evaluation([[devon, 8]], { id: 'from-devon' })])).status).toBe(200);
    signIn('dana');
    expect((await save(copy, [evaluation([[dana, 4]], { id: 'from-dana' })], { at: '2026-12-02T00:00:01.000Z' })).status).toBe(200);
    expect((await stored()).prismEvaluations.map((e) => e.id)).toEqual(['from-devon']);
    expect(entries(await stored())).toEqual([['r-devon', 8], ['r-dana', 4]]);
  });

  it.each([
    ['takes out a rater nobody owns', [[unowned, 6], [dana, 4]], [[dana, 5]]],
    ['starts an evaluation of its own with a rater nobody owns', [[devon, 8]], [[dana, 5], [unowned, 9]]],
  ] as [string, [PrismRater, number][], [PrismRater, number][]][])("a director's older copy that %s is refused", async (what, before, sent) => {
    const copy = await store(evaluation(before));
    signIn('eve');
    await save(copy, [evaluation([...before, [eve, 9]])]);
    const now = await stored();
    signIn('dana');
    const own = what.startsWith('starts') ? { id: 'from-dana' } : {};
    expect((await save(copy, [evaluation(sent, own)], { at: '2026-12-02T00:00:01.000Z' })).status).toBe(409);
    expect(await stored()).toEqual(now);
  });

  it.each([
    ['the project as well as the scores', [[dana, 5], [eve, 1]], { name: 'Renamed' }],
    ["the scores of a rater nobody owns", [[dana, 4], [eve, 1], [unowned, 9]], {}],
    ['nothing of theirs', [[dana, 4], [eve, 1]], {}],
  ] as [string, [PrismRater, number][], Partial<PrismProject>][])("a director's older copy that changes %s is refused with the stored project", async (_what, sent, edit) => {
    const copy = await store(evaluation([[dana, 4], [eve, 1]]));
    signIn('eve');
    await save(copy, [evaluation([[dana, 4], [eve, 9]])]);
    const now = await stored();
    signIn('dana');
    const response = await save(copy, [evaluation(sent)], { at: '2026-12-02T00:00:01.000Z', ...edit });
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ current: { updatedAt: now.updatedAt } });
    expect(await stored()).toEqual(now);
  });
});

describe("an evaluator's save of a scorecard", () => {
  const T1 = '2026-12-01T10:00:00.000Z';
  const T2 = '2026-12-01T11:00:00.000Z';
  const panel: ScorecardRater = { id: 'g1', name: 'Ana Ruiz', role: 'gatekeeper', scores: { S1: 8 }, scoredAt: T1 };
  const eveRow: ScorecardRater = { id: 'g-eve', name: NAMES.eve, role: 'team', userId: 'eve', scores: { S1: 3 }, scoredAt: T1 };
  const card = (...raters: ScorecardRater[]): ScorecardRecord => ({ id: 'c1', projectId: 'p1', kind: 'vbs-2023', gateNumber: 3, raters, createdAt: T1, updatedAt: T1 });
  const patch = (record: ScorecardRecord) => call(patchScorecard, 'PATCH', 'scorecards/c1', { body: record });
  const rows = async () => (await dal.scorecards.get('c1'))?.raters.map((row) => [row.id, row.name, row.userId, row.scores]);

  beforeEach(async () => {
    await store();
    signIn('eve');
  });

  it('may start one with their own row, under their account', async () => {
    const { userId: _userId, ...unstamped } = eveRow;
    expect((await call(postScorecard, 'POST', 'scorecards', { body: card({ ...unstamped, name: 'Ana Ruiz' }) })).status).toBe(201);
    expect(await rows()).toEqual([['g-eve', NAMES.eve, 'eve', { S1: 3 }]]);
  });

  it.each([
    ["another member's row", card({ ...eveRow, userId: 'max' })],
    ['more than one row', card(eveRow, panel)],
  ])('may not start one with %s', async (_what, record) => {
    expect((await call(postScorecard, 'POST', 'scorecards', { body: record })).status).toBe(403);
    expect(await dal.scorecards.list()).toEqual([]);
  });

  it('adds, changes and takes off their own row', async () => {
    await dal.scorecards.create(card(panel));
    expect((await patch(card(panel, eveRow))).status).toBe(200);
    expect((await patch(card(panel, { ...eveRow, scores: { S1: 9, S2: 1 } }))).status).toBe(200);
    expect(await rows()).toEqual([['g1', 'Ana Ruiz', undefined, { S1: 8 }], ['g-eve', NAMES.eve, 'eve', { S1: 9, S2: 1 }]]);
    expect((await patch(card(panel))).status).toBe(200);
    expect(await rows()).toEqual([['g1', 'Ana Ruiz', undefined, { S1: 8 }]]);
  });

  it.each([
    ["another row's scores", card({ ...panel, scores: { S1: 0 } }, eveRow)],
    ["another row's scores, as scored later", card({ ...panel, scores: { S1: 0 }, scoredAt: T2 }, eveRow)],
    ["another row's name", card({ ...panel, name: 'Someone' }, eveRow)],
    ['a second row of theirs', card(panel, eveRow, { ...eveRow, id: 'g-eve-2' })],
    ['the gate it is for', { ...card(panel, eveRow), gateNumber: 4 }],
  ])('is refused when it changes %s', async (_what, record) => {
    await dal.scorecards.create(card(panel, eveRow));
    const before = await rows();
    expect((await patch(record)).status).toBe(403);
    expect(await rows()).toEqual(before);
  });

  it('keeps the rows others scored or added since their copy was read', async () => {
    const later = { ...panel, scores: { S1: 5 }, scoredAt: T2 };
    const maxRow: ScorecardRater = { ...eveRow, id: 'g-max', name: NAMES.max, userId: 'max' };
    await dal.scorecards.create(card(later, eveRow, maxRow));
    expect((await patch(card(panel, { ...eveRow, scores: { S1: 10 } }))).status).toBe(200);
    expect(await rows()).toEqual([['g1', 'Ana Ruiz', undefined, { S1: 5 }], ['g-eve', NAMES.eve, 'eve', { S1: 10 }], ['g-max', NAMES.max, 'max', { S1: 3 }]]);
  });

  it('may not delete one; a director may, and changes any row', async () => {
    await dal.scorecards.create(card(panel, eveRow));
    expect((await call(deleteScorecard, 'DELETE', 'scorecards/c1')).status).toBe(403);
    signIn('dana');
    expect((await call(patchScorecard, 'PATCH', 'scorecards/c1', { body: card({ ...panel, scores: { S1: 1 } }, eveRow), headers: { [BASE_VERSION_HEADER]: T1 } })).status).toBe(200);
    expect((await rows())?.[0]).toEqual(['g1', 'Ana Ruiz', undefined, { S1: 1 }]);
    expect((await call(deleteScorecard, 'DELETE', 'scorecards/c1')).status).toBe(200);
  });
});

describe("a member's own agent, scoring while they do", () => {
  const run: PrismRater = { ...eveRun, id: 'ai-dana', userId: 'dana', aiRun: { source: 'agent', promptId: null, promptVersion: 'v', pastedAt: V1 } };

  it('adds its run, and the score they give from the copy before it is kept too', async () => {
    signIn('dana');
    const copy = await store(evaluation([[dana, 4]]));
    await dal.projects.update('p1', { ...copy, prismEvaluations: [evaluation([[dana, 4], [run, 7]])], updatedAt: '2026-12-01T12:00:00.000Z' });
    expect((await save(copy, [evaluation([[dana, 8]])])).status).toBe(200);
    expect(entries(await stored())).toEqual([['r-dana', 8], ['ai-dana', 7]]);
  });

  it.each([
    ['eve', 'an evaluator'],
    ['dana', 'a director'],
  ] as const)('a run that Undo took out stays out when a page of %s, %s, that still shows it saves a score', async (who, _role) => {
    signIn(who);
    const own = { eve, dana }[who];
    const theirs: PrismRater = { ...run, userId: who };
    const copy = await store(evaluation([[own, 4], [theirs, 7]]));
    await dal.projects.update('p1', { ...copy, prismEvaluations: [evaluation([[own, 4]])], updatedAt: '2026-12-01T12:00:00.000Z' });
    expect((await save(copy, [evaluation([[own, 8], [theirs, 7]])])).status).toBe(200);
    expect(entries(await stored())).toEqual([[own.id, 8]]);

    // Undo took the evaluation out with the run that made it: the person's own first score makes it again.
    await dal.projects.update('p1', { ...(await stored()), prismEvaluations: [], updatedAt: '2026-12-03T00:00:00.000Z' });
    expect((await save(copy, [evaluation([[theirs, 7], [own, 5]])])).status).toBe(200);
    expect(entries(await stored())).toEqual([[own.id, 5]]);
  });

  it('but a run they pasted themselves, and take off as they score, was in their copy: the save is refused, not cut down', async () => {
    signIn('dana');
    const pasted: PrismRater = { ...run, aiRun: { ...run.aiRun!, source: 'paste' } };
    const copy = await store(evaluation([[dana, 4], [pasted, 7]]));
    await dal.projects.update('p1', { ...copy, updatedAt: '2026-12-01T12:00:00.000Z' });
    expect((await save(copy, [evaluation([[dana, 8]])])).status).toBe(409);
    expect(entries(await stored())).toEqual([['r-dana', 4], ['ai-dana', 7]]);
  });
});
