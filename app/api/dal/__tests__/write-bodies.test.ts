import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEMO_GATE_REVIEWS, DEMO_IDEAS } from '@/composition/demo/demo-portfolio';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';

// Every DAL write route reads its body through one parser. A body that is not JSON, or
// a record its schema rejects, gets a 400 and never reaches the database.
const dalCalls = vi.hoisted(() => ({ count: 0 }));

vi.mock('@/app/api/dal/_helpers', () => {
  const allowed = async () => ({ user: { userId: 'u1', role: 'director' }, error: null });
  return { requirePermission: allowed };
});
vi.mock('@/db/client', () => ({ getDb: () => ({}) }));
vi.mock('@/composition/data/dal-server', () => ({
  // Any entity, any method: counts the calls, which must stay at zero.
  createDrizzleDAL: () =>
    new Proxy({}, { get: () => new Proxy({}, { get: () => async () => { dalCalls.count += 1; } }) }),
}));

import * as projects from '@/app/api/dal/projects/route';
import * as projectsBatch from '@/app/api/dal/projects/batch/route';
import * as project from '@/app/api/dal/projects/[id]/route';
import * as ideas from '@/app/api/dal/ideas/route';
import * as idea from '@/app/api/dal/ideas/[id]/route';
import * as gateReviews from '@/app/api/dal/gate-reviews/route';
import * as gateReview from '@/app/api/dal/gate-reviews/[id]/route';
import * as postLaunchReviews from '@/app/api/dal/post-launch-reviews/route';
import * as postLaunchReview from '@/app/api/dal/post-launch-reviews/[id]/route';
import * as scenarios from '@/app/api/dal/scenarios/route';
import * as scenario from '@/app/api/dal/scenarios/[id]/route';
import * as objectives from '@/app/api/dal/objectives/route';
import * as objective from '@/app/api/dal/objectives/[id]/route';
import * as scorecards from '@/app/api/dal/scorecards/route';
import * as scorecard from '@/app/api/dal/scorecards/[id]/route';
import * as portfolio from '@/app/api/dal/portfolio/route';
import * as settings from '@/app/api/dal/settings/route';
import * as replaceAll from '@/app/api/dal/replace-all/route';

type Handler = (req: Request, context: { params: Promise<{ id: string }> }) => Promise<Response>;
const context = { params: Promise.resolve({ id: 'x1' }) };
const ROUTES: [string, Handler, string][] = [
  ['POST /projects', projects.POST, 'POST'],
  ['POST /projects/batch', projectsBatch.POST, 'POST'],
  ['PATCH /projects/:id', project.PATCH, 'PATCH'],
  ['POST /ideas', ideas.POST, 'POST'],
  ['PATCH /ideas/:id', idea.PATCH, 'PATCH'],
  ['POST /gate-reviews', gateReviews.POST, 'POST'],
  ['PATCH /gate-reviews/:id', gateReview.PATCH, 'PATCH'],
  ['POST /post-launch-reviews', postLaunchReviews.POST, 'POST'],
  ['PATCH /post-launch-reviews/:id', postLaunchReview.PATCH, 'PATCH'],
  ['POST /scenarios', scenarios.POST, 'POST'],
  ['PATCH /scenarios/:id', scenario.PATCH, 'PATCH'],
  ['POST /objectives', objectives.POST, 'POST'],
  ['PATCH /objectives/:id', objective.PATCH, 'PATCH'],
  ['POST /scorecards', scorecards.POST, 'POST'],
  ['PATCH /scorecards/:id', scorecard.PATCH, 'PATCH'],
  ['PUT /portfolio', portfolio.PUT, 'PUT'],
  ['PUT /settings', settings.PUT, 'PUT'],
  ['POST /replace-all', replaceAll.POST, 'POST'],
];

const send = (handler: Handler, method: string, body: string) =>
  handler(new Request('http://localhost/api/dal/x', { method, body, headers: { 'content-type': 'application/json' } }), context);

describe('DAL write bodies', () => {
  beforeEach(() => {
    dalCalls.count = 0;
  });

  it.each(ROUTES)('%s answers 400 to a body that is not JSON', async (_name, handler, method) => {
    const response = await send(handler, method, 'not json');
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'The request body is not JSON.' });
    expect(dalCalls.count).toBe(0);
  });

  it.each(ROUTES)('%s answers 400 to a record its schema rejects, naming the fields', async (_name, handler, method) => {
    const response = await send(handler, method, '{}');
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: string; paths: string[] };
    expect(body.error).toBe('The request body is not a valid record.');
    expect(body.paths.length).toBeGreaterThan(0);
    expect(dalCalls.count).toBe(0);
  });

  it.each([
    ['a version that is not a date', [{ id: 'p1', base: 'garbage', project: makeProject({ id: 'p1' }) }]],
    ['one project named twice', [{ id: 'p1', base: null, project: makeProject({ id: 'p1' }) }, { id: 'p1', base: null, project: makeProject({ id: 'p1' }) }]],
    ['a project under another id', [{ id: 'p2', base: null, project: makeProject({ id: 'p1' }) }]],
    ['nothing to do', [{ id: 'p1', base: null, project: null }]],
  ])('POST /projects/batch answers 400 to %s', async (_name, writes) => {
    expect((await send(projectsBatch.POST, 'POST', JSON.stringify(writes))).status).toBe(400);
    expect(dalCalls.count).toBe(0);
  });

  // A PATCH writes the record onto the row its URL names, so the two ids must agree.
  it.each([
    ['PATCH /projects/:id', project.PATCH, makeProject({ id: 'other' })],
    ['PATCH /ideas/:id', idea.PATCH, { ...DEMO_IDEAS[0]!, id: 'other' }],
    ['PATCH /gate-reviews/:id', gateReview.PATCH, { ...DEMO_GATE_REVIEWS[0]!, id: 'other' }],
    ['PATCH /post-launch-reviews/:id', postLaunchReview.PATCH, { id: 'other', projectId: 'p1', reviewType: 'final', metFinancialObjectives: true, reviewedBy: 'Ana', reviewedAt: '2026-12-01T00:00:00.000Z', createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' }],
    ['PATCH /scenarios/:id', scenario.PATCH, { id: 'other', name: 'S', includedProjectIds: [], createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' }],
  ] as const)('%s refuses a record whose id is not the one in the URL', async (_name, handler, record) => {
    const response = await send(handler as Handler, 'PATCH', JSON.stringify(record));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'The record id does not match the URL' });
    expect(dalCalls.count).toBe(0);
  });
});
