// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MATERIALS_GATE_REVIEWS } from '@/composition/demo/demo-materials';
import { BASE_VERSION_HEADER } from '@/composition/data/api/base-version';
import type { ServerDAL } from '@/composition/data/dal-server';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { Db } from '@/db/client';
import { projects as projectsTable } from '@/db/schema';
import { withSignOff, type GateReviewRecord } from '@/modules/gates/model/gate-review';
import type { PrismProject } from '@/modules/projects/model';
import { call, openRouteDatabase } from './route-database';

const session = vi.hoisted(() => ({ name: 'Dana Director' }));
vi.mock('@/platform/auth/auth-session', () => ({ getAuthenticatedUser: async () => ({ userId: session.name, name: session.name, role: 'director' }) }));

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
const recorded: GateReviewRecord = {
  ...review,
  recordedBy: 'Dana Director',
  attendees: review.attendees.map((attendee) => (attendee.signedOff ? { ...attendee, signedBy: 'Dana Director' } : attendee)),
};

let db: Db;
let dal: ServerDAL;

beforeAll(async () => {
  ({ db, dal } = await openRouteDatabase());
});

beforeEach(async () => {
  session.name = 'Dana Director';
  await db.delete(projectsTable);
  await dal.projects.create(project);
});

const patch = (body: GateReviewRecord, base = recorded.updatedAt) =>
  call(PATCH, 'PATCH', `gate-reviews/${recorded.id}`, { body, headers: { [BASE_VERSION_HEADER]: base } });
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

// The second to sign took the first one's signature off, and neither heard of it.
describe('sign-offs after the meeting', () => {
  const unsigned: GateReviewRecord = {
    ...recorded,
    attendees: ['Ana', 'Ben'].map((name) => ({ id: name, name, role: 'Gatekeeper', signedOff: false })),
    conditions: [{ id: 'c1', text: 'Supply contract signed', owner: 'Ana', dueDate: '2027-01-31' }],
  };
  const [first, second] = ['2026-04-02T09:00:00.000Z', '2026-04-02T09:05:00.000Z'];
  const signing = (review: GateReviewRecord, name: string, at: string): GateReviewRecord => ({
    ...review,
    attendees: review.attendees.map((a) => (a.id === name ? withSignOff(a, true, at) : a)),
    updatedAt: at,
  });
  const signed = async () => (await stored())!.attendees.map(({ signedOff, signedAt, signedBy }) => (signedOff ? [signedAt, signedBy] : null));

  /** The server's clock as each of them signs: its date is the one kept. */
  const [firstDay, secondDay] = ['2026-04-02T09:00:03.000Z', '2026-04-02T09:05:03.000Z'];
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(firstDay) });
    await dal.gateReviews.create(unsigned);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('are kept: one made from an older copy is refused with the stored review', async () => {
    expect((await patch(signing(unsigned, 'Ana', first))).status).toBe(200);

    session.name = 'Devon Director';
    vi.setSystemTime(new Date(secondDay));
    const response = await patch(signing(unsigned, 'Ben', second));

    expect(response.status).toBe(409);
    const { current } = await response.json();
    expect(await signed()).toEqual([[firstDay, 'Dana Director'], null]);
    // Made from the stored copy, it goes in beside the first.
    expect((await patch(signing(current, 'Ben', second), first)).status).toBe(200);
    expect(await signed()).toEqual([[firstDay, 'Dana Director'], [secondDay, 'Devon Director']]);
  });

  it('so is a condition marked met', async () => {
    const met = { ...unsigned, conditions: [{ ...unsigned.conditions![0]!, metAt: first }], updatedAt: first };
    expect((await patch(met)).status).toBe(200);
    expect((await patch(signing(unsigned, 'Ben', second))).status).toBe(409);
    expect((await stored())!.conditions).toMatchObject([{ metAt: first }]);
  });

  it('carry the account that ticked them and the day, whatever the browser says', async () => {
    const claimed = signing(unsigned, 'Ana', first);
    claimed.attendees[0] = { ...claimed.attendees[0]!, signedBy: 'Someone else', signedAt: '2020-01-01T00:00:00.000Z' };
    await patch(claimed);
    expect(await signed()).toEqual([[firstDay, 'Dana Director'], null]);

    // A later save leaves a stored one as it is, and one taken back is gone.
    session.name = 'Devon Director';
    const later = signing(claimed, 'Ana', second);
    await patch(later, first);
    expect(await signed()).toEqual([[firstDay, 'Dana Director'], null]);
    await patch({ ...later, attendees: unsigned.attendees, updatedAt: '2026-04-02T09:06:00.000Z' }, second);
    expect(await signed()).toEqual([null, null]);
  });

  it('answers 428 to a save that names no version', async () => {
    expect((await call(PATCH, 'PATCH', `gate-reviews/${unsigned.id}`, { body: unsigned })).status).toBe(428);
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
