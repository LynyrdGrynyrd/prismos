// @vitest-environment node
import { eq } from 'drizzle-orm';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEMO_GATE_REVIEWS, DEMO_IDEAS, DEMO_PORTFOLIO } from '@/composition/demo/demo-portfolio';
import { BASE_VERSION_HEADER, READ_VERSIONS_HEADER, UNREAD_HEADER } from '@/composition/data/api/base-version';
import type { ServerDAL } from '@/composition/data/dal-server';
import { emptySnapshot } from '@/composition/data/replace-all-snapshot';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { Db } from '@/db/client';
import { ideas as ideasTable, objectives as objectivesTable, portfolios as portfoliosTable, projects as projectsTable, scenarios as scenariosTable } from '@/db/schema';
import { DEFAULT_PORTFOLIO_SETTINGS } from '@/modules/portfolio/model';
import type { Objective, ScorecardRecord } from '@/modules/strategy/model';
import type { Scenario } from '@/modules/scenarios/model/scenario';
import type { PostLaunchReview } from '@/modules/gates/model';
import { call, openRouteDatabase } from './route-database';

// Every write that cannot land says so in the answer, and the log says which table, never what was in it.
vi.mock('@/platform/auth/auth-session', () => ({ getAuthenticatedUser: async () => ({ userId: 'd1', name: 'Dana Director', role: 'director' }) }));

import * as projects from '@/app/api/dal/projects/route';
import * as project from '@/app/api/dal/projects/[id]/route';
import * as ideas from '@/app/api/dal/ideas/route';
import * as idea from '@/app/api/dal/ideas/[id]/route';
import * as gateReviews from '@/app/api/dal/gate-reviews/route';
import * as gateReview from '@/app/api/dal/gate-reviews/[id]/route';
import * as postLaunchReviews from '@/app/api/dal/post-launch-reviews/route';
import * as postLaunchReview from '@/app/api/dal/post-launch-reviews/[id]/route';
import * as scenarios from '@/app/api/dal/scenarios/route';
import * as scenario from '@/app/api/dal/scenarios/[id]/route';
import * as objective from '@/app/api/dal/objectives/[id]/route';
import * as scorecard from '@/app/api/dal/scorecards/[id]/route';
import * as portfolio from '@/app/api/dal/portfolio/route';
import * as replaceAll from '@/app/api/dal/replace-all/route';
import * as versionsRoute from '@/app/api/dal/versions/route';

const at = '2026-12-01T00:00:00.000Z';
const SECRET = 'LOGSECRET-abc123';
const PROJECT = makeProject({ id: 'p1', description: SECRET, updatedAt: at });
const IDEA = { ...DEMO_IDEAS[0]!, id: 'i1', description: SECRET };
const REVIEW = { ...DEMO_GATE_REVIEWS[0]!, id: 'g1', projectId: 'p1', rationale: SECRET };
const SCENARIO: Scenario = { id: 's1', name: SECRET, includedProjectIds: ['p1'], createdAt: at, updatedAt: at };
const LAUNCH: PostLaunchReview = { id: 'l1', projectId: 'p1', reviewType: 'final', metFinancialObjectives: true, reviewedBy: SECRET, reviewedAt: at, createdAt: at, updatedAt: at };
const OBJECTIVE: Objective = { id: 'o1', portfolioId: 'x', title: SECRET, owner: '', period: '', sortOrder: 0, keyResults: [], createdAt: at, updatedAt: at };
const SCORECARD: ScorecardRecord = { id: 'c1', projectId: 'p1', kind: 'vbs-2023', gateNumber: 3, raters: [], createdAt: at, updatedAt: at };

let db: Db;
let dal: ServerDAL;
const logged = vi.spyOn(console, 'error');

beforeAll(async () => {
  ({ db, dal } = await openRouteDatabase());
});

beforeEach(async () => {
  logged.mockImplementation(() => {});
  await db.delete(scenariosTable);
  await db.delete(ideasTable);
  await db.delete(projectsTable);
  await dal.projects.create(PROJECT);
});

afterEach(() => {
  expect(JSON.stringify(logged.mock.calls.map((line) => line.map((part) => (part instanceof Error ? `${part.message} ${String(part.cause)}` : part))))).not.toContain(SECRET);
  logged.mockReset();
});

describe('a write to a record that is not stored', () => {
  const RECORDS = [
    ['projects', project, { ...PROJECT, id: 'gone' }, { [BASE_VERSION_HEADER]: at }],
    ['ideas', idea, { ...IDEA, id: 'gone' }, { [BASE_VERSION_HEADER]: at }],
    ['gate-reviews', gateReview, { ...REVIEW, id: 'gone' }, { [BASE_VERSION_HEADER]: at }],
    ['post-launch-reviews', postLaunchReview, { ...LAUNCH, id: 'gone' }, { [BASE_VERSION_HEADER]: at }],
    ['scenarios', scenario, { ...SCENARIO, id: 'gone' }, { [BASE_VERSION_HEADER]: at }],
    ['objectives', objective, { ...OBJECTIVE, id: 'gone' }, { [BASE_VERSION_HEADER]: at }],
    ['scorecards', scorecard, { ...SCORECARD, id: 'gone' }, {}],
  ] as const;

  it.each(RECORDS)('PATCH /%s/:id answers 404', async (path, route, body, headers) => {
    const response = await call(route.PATCH, 'PATCH', `${path}/gone`, { body, headers });
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'Not found' });
  });

  it('a project edit without its version answers 404 too', async () => {
    expect((await call(project.PATCH, 'PATCH', 'projects/gone', { body: { ...PROJECT, id: 'gone' } })).status).toBe(404);
  });

  it.each(RECORDS)('DELETE /%s/:id answers 404', async (path, route) => {
    expect((await call(route.DELETE, 'DELETE', `${path}/gone`)).status).toBe(404);
  });

  it('a delete that removes a record answers 200, and the same again 404', async () => {
    expect((await call(project.DELETE, 'DELETE', 'projects/p1')).status).toBe(200);
    expect((await call(project.DELETE, 'DELETE', 'projects/p1')).status).toBe(404);
  });
});

describe("a director's save of a scorecard made from an older copy", () => {
  const row = (id: string, userId: string) => ({ id, name: id, role: 'gatekeeper' as const, scores: { S1: 7 }, scoredAt: at, userId });
  const later = '2026-12-02T00:00:00.000Z';
  const save = (raters: ScorecardRecord['raters'], base: string, updatedAt: string) =>
    call(scorecard.PATCH, 'PATCH', 'scorecards/c1', { body: { ...SCORECARD, raters, updatedAt }, headers: { [BASE_VERSION_HEADER]: base } });

  it('answers 409 and keeps the row someone added meanwhile', async () => {
    await dal.scorecards.create(SCORECARD);
    await dal.scorecards.saveOwn('c1', { ...SCORECARD, raters: [row('r-eva', 'e1')] }, { userId: 'e1', name: 'Eva', mayEdit: false });

    const response = await save([row('r-dana', 'd1')], at, later);

    expect(response.status).toBe(409);
    const stored = (await dal.scorecards.get('c1'))!;
    expect(stored.raters.map((rater) => rater.id)).toEqual(['r-eva']);
    expect(await response.json()).toMatchObject({ current: { id: 'c1', updatedAt: stored.updatedAt } });

    // Made from the stored copy, it goes through.
    expect((await save([...stored.raters, row('r-dana', 'd1')], stored.updatedAt, new Date().toISOString())).status).toBe(200);
    expect((await dal.scorecards.get('c1'))?.raters.map((rater) => rater.id)).toEqual(['r-eva', 'r-dana']);
  });

  it('answers 428 when it names no version, and 404 when the scorecard is gone', async () => {
    await dal.scorecards.create(SCORECARD);
    expect((await call(scorecard.PATCH, 'PATCH', 'scorecards/c1', { body: SCORECARD })).status).toBe(428);
    expect((await call(scorecard.PATCH, 'PATCH', 'scorecards/gone', { body: { ...SCORECARD, id: 'gone' } })).status).toBe(404);
  });
});

// Two directors overwrote each other's settings, objectives and idea reviews without a word.
describe('a save made from an older copy of any other record', () => {
  const idea1 = { ...IDEA, updatedAt: at };
  const [first, second] = ['2026-12-02T00:00:00.000Z', '2026-12-03T00:00:00.000Z'];
  const KINDS = [
    ['ideas', idea, idea1, { reviewNotes: 'Ask legal first' }, { score: 9 }, () => dal.ideas.get('i1')],
    ['objectives', objective, OBJECTIVE, { owner: 'Ann' }, { period: '2027' }, () => dal.objectives.get('o1')],
    ['post-launch-reviews', postLaunchReview, LAUNCH, { lessonsLearned: 'Sample earlier' }, { actualRevenue12m: 9 }, () => dal.postLaunchReviews.get(LAUNCH.id)],
    ['scenarios', scenario, SCENARIO, { name: 'Theirs' }, { includedProjectIds: [] }, () => dal.scenarios.get(SCENARIO.id)],
  ] as const;

  beforeEach(async () => {
    await db.delete(objectivesTable);
    await dal.ideas.create(idea1);
    await dal.objectives.create(OBJECTIVE);
    await dal.postLaunchReviews.create(LAUNCH);
    await dal.scenarios.create(SCENARIO);
  });

  it.each(KINDS)('%s: answers 409 with the stored one, and keeps it', async (path, route, record, theirs, mine, stored) => {
    const save = (change: object, base: string, updatedAt: string) =>
      call(route.PATCH, 'PATCH', `${path}/${record.id}`, { body: { ...record, ...change, updatedAt }, headers: { [BASE_VERSION_HEADER]: base } });
    expect((await save(theirs, at, first)).status).toBe(200);

    const response = await save(mine, at, second);

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ current: { ...theirs, updatedAt: first } });
    expect(await stored()).toMatchObject({ ...theirs, updatedAt: first });
    // Made from the stored copy, it goes through, with both changes.
    expect((await save({ ...theirs, ...mine }, first, second)).status).toBe(200);
    expect(await stored()).toMatchObject({ ...theirs, ...mine });
  });

  it.each(KINDS)('%s: answers 428 when it names no version', async (path, route, record) => {
    expect((await call(route.PATCH, 'PATCH', `${path}/${record.id}`, { body: record })).status).toBe(428);
  });
});

describe('the portfolio', () => {
  const save = (change: Partial<typeof DEMO_PORTFOLIO>, base?: string) =>
    call(portfolio.PUT, 'PUT', 'portfolio', { body: { ...DEMO_PORTFOLIO, ...change }, ...(base === undefined ? {} : { headers: { [BASE_VERSION_HEADER]: base } }) });
  const stored = async () => (await db.select().from(portfoliosTable)).map((row) => row.id);
  const later = '2026-12-02T00:00:00.000Z';

  beforeEach(async () => {
    await db.delete(portfoliosTable);
    expect((await save({ updatedAt: at })).status).toBe(200);
  });

  it('is not saved over from an older copy', async () => {
    expect((await save({ name: 'Theirs', updatedAt: later }, at)).status).toBe(200);
    expect((await save({ name: 'Mine', updatedAt: '2026-12-03T00:00:00.000Z' }, at)).status).toBe(409);
    expect((await dal.portfolio.get())?.name).toBe('Theirs');
  });

  // The save went in as a second row, which nothing reads: "Settings saved", and gone on reload.
  it('is not saved beside the one an import or Clear All has put in its place', async () => {
    await dal.replaceAll({ projects: [], ideas: [], portfolio: { ...DEMO_PORTFOLIO, id: 'new', updatedAt: later }, gateReviews: [], postLaunchReviews: [], scenarios: [], objectives: [], scorecards: [] });

    const response = await save({ name: 'Too late', updatedAt: '2026-12-03T00:00:00.000Z' }, at);

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ current: { id: 'new' } });
    expect(await stored()).toEqual(['new']);
  });

  it('a first save finds one stored since: 409', async () => {
    expect((await save({ id: 'mine' })).status).toBe(409);
    expect(await stored()).toEqual([DEMO_PORTFOLIO.id]);
  });
});

describe('a replace of everything', () => {
  const next = { ...emptySnapshot(DEFAULT_PORTFOLIO_SETTINGS), projects: [makeProject({ id: 'new' })] };
  const versions = async () => JSON.stringify((await (await call(versionsRoute.GET, 'GET', 'versions')).json()).versions);
  const replace = (read?: string) => call(replaceAll.POST, 'POST', 'replace-all', { body: next, ...(read === undefined ? {} : { headers: { [READ_VERSIONS_HEADER]: read } }) });
  const stored = async () => (await dal.projects.list()).map(({ id, name }) => [id, name]);

  // It was deleted, in no copy, and nobody was told.
  it('is refused once a colleague has stored something since its copy was read', async () => {
    const read = await versions();
    await dal.projects.update('p1', { ...PROJECT, name: 'Their edit', updatedAt: '2026-12-02T00:00:00.000Z' });

    expect((await replace(read)).status).toBe(409);
    expect(await stored()).toEqual([['p1', 'Their edit']]);

    expect((await replace(await versions())).status).toBe(200);
    expect(await stored()).toEqual([['new', next.projects[0]!.name]]);
  });

  it('goes through without versions, as a page opened before the update sends it', async () => {
    expect((await replace()).status).toBe(200);
    expect((await stored()).map(([id]) => id)).toEqual(['new']);
  });
});

describe('a list with a row its schema rejects', () => {
  it('says how many records it leaves out', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await dal.projects.create({ ...PROJECT, id: 'p2' });
    await db.update(projectsTable).set({ stage: 'unknown' }).where(eq(projectsTable.id, 'p2'));

    const response = await call(projects.GET, 'GET', 'projects');

    expect(response.headers.get(UNREAD_HEADER)).toBe('1');
    expect(await response.json()).toMatchObject([{ id: 'p1' }]);
    expect((await call(ideas.GET, 'GET', 'ideas')).headers.get(UNREAD_HEADER)).toBe('0');
  });
});

describe('a record the database cannot take', () => {
  it.each([
    ['a date that is not one', ideas.POST, 'ideas', { ...IDEA, createdAt: SECRET }, 'createdAt is not a date.'],
    ['a submitted date that is not one', ideas.POST, 'ideas', { ...IDEA, submittedAt: 'next week' }, 'submittedAt is not a date.'],
    ['an empty id', ideas.POST, 'ideas', { ...IDEA, id: '' }, 'The id is empty.'],
    ['a blank id', projects.POST, 'projects', { ...PROJECT, id: '  ' }, 'The id is empty.'],
    ['a review of no project', gateReviews.POST, 'gate-reviews', { ...REVIEW, projectId: 'ghost' }, 'The record names something that is not stored.'],
    ['a post-launch review of no project', postLaunchReviews.POST, 'post-launch-reviews', { ...LAUNCH, projectId: 'ghost' }, 'The record names something that is not stored.'],
  ])('%s answers 400', async (_name, handler, url, body, error) => {
    const response = await call(handler, 'POST', url, { body });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error });
  });

  it('an id already stored answers 409, and keeps the stored record', async () => {
    const response = await call(projects.POST, 'POST', 'projects', { body: { ...PROJECT, name: 'Second copy' } });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'That record is already stored.' });
    expect((await dal.projects.get('p1'))?.name).toBe(PROJECT.name);
  });

  it('logs the table and a short code for it', async () => {
    await call(gateReviews.POST, 'POST', 'gate-reviews', { body: { ...REVIEW, projectId: 'ghost' } });
    expect(logged.mock.calls).toEqual([['[dal] A database call failed.', { code: 'SQLITE_CONSTRAINT_FOREIGNKEY', table: 'gateReviews' }]]);
  });

  it('a replace-all with a bad record changes nothing', async () => {
    const snapshot = { projects: [{ ...PROJECT, id: 'new' }], ideas: [], portfolio: DEMO_PORTFOLIO, gateReviews: [{ ...REVIEW, projectId: 'ghost' }], postLaunchReviews: [], scenarios: [] };
    expect((await call(replaceAll.POST, 'POST', 'replace-all', { body: snapshot })).status).toBe(400);
    expect((await dal.projects.list()).map((stored) => stored.id)).toEqual(['p1']);
  });

  it('anything else the database refuses answers a plain 500', async () => {
    vi.spyOn(db, 'transaction').mockRejectedValueOnce(Object.assign(new Error('database is locked'), { name: 'LibsqlError', code: 'SQLITE_BUSY' }));
    const response = await call(scenarios.POST, 'POST', 'scenarios', { body: SCENARIO });
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'The server could not do that.' });
    expect(logged.mock.calls).toEqual([['[dal] A database call failed.', { code: 'SQLITE_BUSY', table: null }]]);
  });
});

describe('a scenario that names a project that is not stored', () => {
  it('is not created', async () => {
    expect((await call(scenarios.POST, 'POST', 'scenarios', { body: { ...SCENARIO, includedProjectIds: ['p1', 'ghost'] } })).status).toBe(400);
    expect(await dal.scenarios.list()).toEqual([]);
  });

  it('keeps its stored name and projects on an update', async () => {
    await dal.scenarios.create(SCENARIO);
    const response = await call(scenario.PATCH, 'PATCH', 'scenarios/s1', { body: { ...SCENARIO, name: 'Renamed', includedProjectIds: ['ghost'] }, headers: { [BASE_VERSION_HEADER]: at } });
    expect(response.status).toBe(400);
    expect(await dal.scenarios.get('s1')).toEqual(SCENARIO);
  });
});

describe('a request body over the limit', () => {
  const MB = 1024 * 1024;
  /** A streamed body of `size` bytes, which says nothing of its length and counts what is read of it. */
  function streamed(size: number) {
    let read = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (read >= size) return controller.close();
        read += 64 * 1024;
        controller.enqueue(new Uint8Array(64 * 1024).fill(0x20));
      },
    });
    const request = new Request('http://localhost/api/dal/ideas', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
      duplex: 'half',
    } as RequestInit);
    return { request, read: () => read };
  }

  it.each([
    ['a record over 2 MB', projects.POST, 'projects', 2 * MB + 1],
    ['settings over 2 MB', portfolio.PUT, 'portfolio', 2 * MB + 1],
    ['a single history write over 2 MB', portfolio.PUT, 'portfolio?history', 2 * MB + 1],
    ['a first browser copy over 30 MB', portfolio.PUT, 'portfolio?first-copy', 30 * MB + 1],
    ['a replace-all over 30 MB', replaceAll.POST, 'replace-all', 30 * MB + 1],
  ])('%s answers 413 by its Content-Length, before it is read', async (_name, handler, url, length) => {
    const response = await call(handler, 'POST', url, { body: '{}', headers: { 'content-length': String(length) } });
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: 'The request body is too large.' });
  });

  it('is cut off while reading when it does not say its length', async () => {
    const { request, read } = streamed(40 * MB);
    expect((await ideas.POST(request)).status).toBe(413);
    expect(read()).toBeLessThan(3 * MB);
  });

  it('a replace-all takes more than one record may', async () => {
    // 3 MB of spaces: read whole, then refused as not JSON.
    expect((await replaceAll.POST(streamed(3 * MB).request)).status).toBe(400);
  });
});
