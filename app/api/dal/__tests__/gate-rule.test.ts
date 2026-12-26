// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { BASE_VERSION_HEADER } from '@/composition/data/api/base-version';
import type { ServerDAL } from '@/composition/data/dal-server';
import { emptySnapshot } from '@/composition/data/replace-all-snapshot';
import { DEMO_GATE_REVIEWS } from '@/composition/demo/demo-portfolio';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { Db } from '@/db/client';
import { projects as projectsTable } from '@/db/schema';
import type { GateReviewRecord } from '@/modules/gates/model';
import { DEFAULT_PORTFOLIO_SETTINGS } from '@/modules/portfolio/model';
import type { PrismProject } from '@/modules/projects/model';
import { call, openRouteDatabase } from './route-database';

// A page holds to this rule itself; the server holds a director's own program to it too.
vi.mock('@/platform/auth/auth-session', () => ({ getAuthenticatedUser: async () => ({ userId: 'd1', name: 'Dana Director', role: 'director' }) }));

import { POST as batch } from '@/app/api/dal/projects/batch/route';
import { PATCH } from '@/app/api/dal/projects/[id]/route';
import { POST as create } from '@/app/api/dal/projects/route';
import { POST as decide } from '@/app/api/dal/gate-reviews/route';
import { DELETE as deleteReview } from '@/app/api/dal/gate-reviews/[id]/route';
import { POST as replaceAll } from '@/app/api/dal/replace-all/route';

const REFUSED = { error: 'Moving to that stage takes a gate decision.' };

let db: Db;
let dal: ServerDAL;
let version = 0;
/** The project changed as a page sends it: stamped later than the copy it was made from. */
const edit = (project: PrismProject, change: Partial<PrismProject>): PrismProject => ({ ...project, ...change, updatedAt: new Date(Date.UTC(2026, 11, 2, 0, 0, ++version)).toISOString() });
const from = (project: PrismProject) => ({ [BASE_VERSION_HEADER]: project.updatedAt });
const save = (before: PrismProject, after: PrismProject) => call(PATCH, 'PATCH', `projects/${before.id}`, { body: after, headers: from(before) });
const update = (before: PrismProject, after: PrismProject) => call(batch, 'POST', 'projects/batch', { body: [{ id: before.id, base: before.updatedAt, project: after }] });

const place = ({ stage, gateNumber, status }: PrismProject) => ({ stage, gateNumber, status });
const decision = (id: string, before: PrismProject, after: PrismProject): GateReviewRecord => ({
  ...DEMO_GATE_REVIEWS[0]!, id, projectId: before.id, gateNumber: 4, decision: 'go', before: place(before), after: place(after), createdAt: after.updatedAt, updatedAt: after.updatedAt,
});
const record = (review: GateReviewRecord, before: PrismProject, after: PrismProject) => call(decide, 'POST', 'gate-reviews', { body: { review, project: after }, headers: from(before) });

const inDevelopment = makeProject({ id: 'p1', stage: 'development', gateNumber: 3, updatedAt: '2026-12-01T00:00:00.000Z' });
const launched = makeProject({ id: 'p2', stage: 'launch', gateNumber: 5, updatedAt: '2026-12-01T00:00:00.000Z' });

beforeAll(async () => {
  ({ db, dal } = await openRouteDatabase());
});
beforeEach(async () => {
  await db.delete(projectsTable);
  await dal.projects.create(inDevelopment);
  await dal.projects.create(launched);
});

describe('a stage move past a gate that nobody decided at', () => {
  it.each([
    ['forward', 'testing' as const, 4],
    ['two gates on', 'launch' as const, 5],
    ['back', 'business-case' as const, 2],
  ])('is refused %s, by a save and by an update of several', async (_way, stage, gateNumber) => {
    const moved = edit(inDevelopment, { stage, gateNumber });
    for (const response of [await save(inDevelopment, moved), await update(inDevelopment, moved)]) {
      expect([response.status, await response.json()]).toEqual([400, REFUSED]);
    }
    expect(await dal.projects.get('p1')).toEqual(inDevelopment);
  });

  it('is refused with a decision that moved it elsewhere, and in a stage its process lacks', async () => {
    const testing = edit(inDevelopment, { stage: 'testing', gateNumber: 4 });
    expect((await record(decision('g1', inDevelopment, testing), inDevelopment, testing)).status).toBe(201);
    expect((await save(testing, edit(testing, { stage: 'launch', gateNumber: 5 }))).status).toBe(400);
    const toTd = await save(testing, edit(testing, { trackType: 'technology-development', processVariant: 'td' }));
    expect([toTd.status, await toTd.json()]).toEqual([400, { error: 'That process variant has no stage for this project.' }]);
  });
});

describe('every move the app makes', () => {
  it('through a stage no gate closes, and an update’s Undo back', async () => {
    const after = edit(launched, { stage: 'post-launch' });
    expect((await save(launched, after)).status).toBe(200);
    expect((await update(after, launched)).status).toBe(200);
    expect((await update(launched, after)).status).toBe(200);
    expect((await update(after, launched)).status).toBe(200);
    expect((await dal.projects.get('p2'))?.stage).toBe('launch');
  });

  it('by a change of process and the move it opens, saved together', async () => {
    expect((await save(inDevelopment, edit(inDevelopment, { processVariant: 'xpress', stage: 'testing', gateNumber: 3 }))).status).toBe(200);
  });

  it('by a decision, and its Undo: the project first, then the review', async () => {
    const testing = edit(inDevelopment, { stage: 'testing', gateNumber: 4 });
    const launch = edit(testing, { stage: 'launch', gateNumber: 5 });
    expect((await record(decision('g1', inDevelopment, testing), inDevelopment, testing)).status).toBe(201);
    expect((await record(decision('g2', testing, launch), testing, launch)).status).toBe(201);
    const undone = edit(launch, place(testing));
    expect((await save(launch, undone)).status).toBe(200);
    // The one before it undone at once: the latest review is still on its way out.
    expect((await save(undone, edit(undone, place(inDevelopment)))).status).toBe(200);
    expect((await call(deleteReview, 'DELETE', 'gate-reviews/g2')).status).toBe(200);
    expect((await call(deleteReview, 'DELETE', 'gate-reviews/g1')).status).toBe(200);
  });

  it('by a new project, as the first copy from a browser makes them, and by a replace of everything', async () => {
    const late = makeProject({ id: 'p3', stage: 'testing', gateNumber: 4 });
    expect((await call(create, 'POST', 'projects', { body: late })).status).toBe(201);
    expect((await call(batch, 'POST', 'projects/batch', { body: [{ id: 'p4', base: null, project: { ...late, id: 'p4' } }] })).status).toBe(200);
    const moved = edit(inDevelopment, { stage: 'launch', gateNumber: 5 });
    expect((await call(replaceAll, 'POST', 'replace-all', { body: { ...emptySnapshot(DEFAULT_PORTFOLIO_SETTINGS), projects: [moved] } })).status).toBe(200);
    expect(await dal.projects.list()).toEqual([moved]);
  });
});
