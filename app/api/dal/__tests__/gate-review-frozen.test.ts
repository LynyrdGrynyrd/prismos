// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MATERIALS_GATE_REVIEWS } from '@/composition/demo/demo-materials';
import { BASE_VERSION_HEADER } from '@/composition/data/api/base-version';
import type { ServerDAL } from '@/composition/data/dal-server';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { Db } from '@/db/client';
import { projects as projectsTable } from '@/db/schema';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import type { PrismProject } from '@/modules/projects/model';
import { call, openRouteDatabase } from './route-database';

vi.mock('@/platform/auth/auth-session', () => ({ getAuthenticatedUser: async () => ({ userId: 'd1', name: 'Dana Director', role: 'director' }) }));

import { DELETE, PATCH } from '@/app/api/dal/gate-reviews/[id]/route';
import { POST } from '@/app/api/dal/gate-reviews/route';

const project = makeProject({ id: 'p1', stage: 'development', gateNumber: 3, updatedAt: '2026-04-01T00:00:00.000Z' });
const review: GateReviewRecord = {
  ...MATERIALS_GATE_REVIEWS[0]!,
  projectId: project.id,
  createdAt: '2026-03-18T10:00:00.000Z',
  updatedAt: '2026-03-18T10:00:00.000Z',
  decidedBy: 'Portfolio Review Board',
  resourcesCommitted: true,
  committedBudget: 500_000,
  before: { stage: 'business-case', gateNumber: 2, status: 'active' },
  after: { stage: 'development', gateNumber: 3, status: 'active' },
  snapshot: {
    gateNumber: 3,
    capturedAt: '2026-03-18T10:00:00.000Z',
    ecv: 1_200_000,
    formulaVariant: 'gate-specific',
    inputs: {
      payoff: 4_000_000,
      probabilityCommercialSuccess: 0.6,
      probabilityValidationSuccess: 0.8,
      probabilityDevelopmentSuccess: 0.7,
      probabilityFeasibilitySuccess: 0.9,
      commercializationCost: 300_000,
      validationCost: 200_000,
      devCost: 500_000,
      feasibilityCost: 100_000,
    },
    ps: 0.63,
    prismScore: 70.6,
    pi: 1.5,
    resourcesRemaining: 800_000,
  },
};
const recorded: GateReviewRecord = { ...review, recordedBy: 'Dana Director' };

let db: Db;
let dal: ServerDAL;

beforeAll(async () => {
  ({ db, dal } = await openRouteDatabase());
});

beforeEach(async () => {
  await db.delete(projectsTable);
  await dal.projects.create(project);
});

const patch = (body: GateReviewRecord) => call(PATCH, 'PATCH', `gate-reviews/${recorded.id}`, { body });
const stored = () => dal.gateReviews.get(review.id);

// A recorded decision is evidence for a later check of the estimates, so what it decided, why, when,
// on what figures and by whom stay as recorded. The store never sends a change to them; the route refuses one too.
describe('PATCH /gate-reviews/:id keeps a recorded decision as recorded', () => {
  beforeEach(async () => {
    await dal.gateReviews.create(recorded);
  });

  it.each([
    ['decision', { ...recorded, decision: 'kill' as const }],
    ['rationale', { ...recorded, rationale: 'On reflection, no.' }],
    ['gate', { ...recorded, gateNumber: 4 }],
    ['review date', { ...recorded, reviewDate: '2027-01-01' }],
    ['date it was recorded', { ...recorded, createdAt: '2025-01-01T00:00:00.000Z' }],
    ['snapshot', { ...recorded, snapshot: { ...recorded.snapshot!, ps: 0.9 } }],
    ['state before', { ...recorded, before: { stage: 'development' as const, gateNumber: 3, status: 'active' as const } }],
    ['decider', { ...recorded, decidedBy: 'Someone else' }],
    ['recorder', { ...recorded, recordedBy: 'Someone else' }],
    ['committed budget', { ...recorded, committedBudget: 1 }],
  ])('refuses a change to its %s', async (_field, body) => {
    const response = await patch(body);

    expect(response.status).toBe(409);
    expect(await stored()).toEqual(recorded);
  });

  it('saves a change to what can follow the decision, and keeps who recorded it when the browser does not know', async () => {
    const response = await patch({ ...review, minutesSummary: 'Plant trial booked for March.', updatedAt: '2026-04-01T00:00:00.000Z' });

    expect(response.status).toBe(200);
    expect(await stored()).toMatchObject({ minutesSummary: 'Plant trial booked for March.', recordedBy: 'Dana Director' });
  });
});

describe('POST /gate-reviews', () => {
  const moved: PrismProject = { ...project, stage: 'testing', gateNumber: 4, updatedAt: '2026-04-02T00:00:00.000Z' };
  const record = (body: unknown, base: string | null = project.updatedAt) =>
    call(POST, 'POST', 'gate-reviews', { body, headers: base === null ? {} : { [BASE_VERSION_HEADER]: base } });
  const unchanged = async () => {
    expect(await dal.projects.get(project.id)).toEqual(project);
    expect(await dal.gateReviews.list()).toEqual([]);
  };

  it('stores a decision with the project it moved, and names the signed-in user as its recorder', async () => {
    const response = await record({ review: { ...review, recordedBy: 'Someone else' }, project: moved });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual(recorded);
    expect(await stored()).toEqual(recorded);
    expect(await dal.projects.get(project.id)).toEqual(moved);
  });

  it('stores neither when the project changed since, and answers with the stored one', async () => {
    const response = await record({ review, project: moved }, '2026-03-01T00:00:00.000Z');

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ current: project });
    await unchanged();
  });

  it('stores neither when the review cannot be stored', async () => {
    await dal.gateReviews.create({ ...review, rationale: 'The first one' });
    expect((await record({ review, project: moved })).status).toBe(409);
    expect(await dal.projects.get(project.id)).toEqual(project);
    expect((await stored())?.rationale).toBe('The first one');
  });

  it.each([
    [400, 'the review is of another project', { review: { ...review, projectId: 'p2' }, project: moved }, project.updatedAt],
    [404, 'the project is not stored', { review: { ...review, projectId: 'p2' }, project: { ...moved, id: 'p2' } }, project.updatedAt],
    [428, 'it does not say which copy of the project it was made from', { review, project: moved }, null],
    [400, 'the project does not parse', { review, project: { ...moved, stage: 'nowhere' } }, project.updatedAt],
  ])('answers %i when %s', async (status, _why, body, base) => {
    expect((await record(body, base)).status).toBe(status);
    await unchanged();
  });

  it('still takes a review on its own, under the signed-in user', async () => {
    const response = await record({ ...review, recordedBy: 'Someone else' }, null);

    expect(response.status).toBe(201);
    expect((await stored())?.recordedBy).toBe('Dana Director');
    expect(await dal.projects.get(project.id)).toEqual(project);
  });
});

it('DELETE /gate-reviews/:id takes back the latest decision only', async () => {
  const later: GateReviewRecord = { ...recorded, id: 'later', gateNumber: 4, createdAt: '2026-08-12T10:00:00.000Z' };
  await dal.gateReviews.create(recorded);
  await dal.gateReviews.create(later);
  const undo = async (id: string) => (await call(DELETE, 'DELETE', `gate-reviews/${id}`)).status;

  expect(await undo(recorded.id)).toBe(409);
  expect(await stored()).not.toBeNull();
  expect(await undo('later')).toBe(200);
  expect(await undo(recorded.id)).toBe(200);
  expect(await dal.gateReviews.list()).toEqual([]);
});
