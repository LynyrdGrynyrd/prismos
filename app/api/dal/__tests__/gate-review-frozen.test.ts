import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MATERIALS_GATE_REVIEWS } from '@/composition/demo/demo-materials';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';

// Handoff block 5: a recorded decision is evidence for a later check of the estimates, so its
// decision, gate, date, before and after states and snapshot stay as recorded. The store never
// sends a change to them (updateGateReview's type leaves them out); the route refuses one too.
const store = vi.hoisted(() => ({ stored: null as unknown, updates: [] as unknown[] }));

vi.mock('@/app/api/dal/_helpers', () => ({
  requirePermission: async () => ({ user: { userId: 'u1', role: 'director' }, error: null }),
}));
vi.mock('@/db/client', () => ({ getDb: () => ({}) }));
vi.mock('@/composition/data/dal-server', () => ({
  createDrizzleDAL: () => ({
    gateReviews: {
      get: async () => store.stored,
      update: async (_id: string, record: unknown) => {
        store.updates.push(record);
      },
    },
  }),
}));

import { PATCH } from '@/app/api/dal/gate-reviews/[id]/route';

const recorded: GateReviewRecord = {
  ...MATERIALS_GATE_REVIEWS[0]!,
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

const patch = (body: GateReviewRecord) =>
  PATCH(new Request(`http://localhost/api/dal/gate-reviews/${recorded.id}`, { method: 'PATCH', body: JSON.stringify(body) }), {
    params: Promise.resolve({ id: recorded.id }),
  });

describe('PATCH /gate-reviews/:id keeps a recorded decision as recorded', () => {
  beforeEach(() => {
    store.stored = recorded;
    store.updates = [];
  });

  it.each([
    ['decision', { ...recorded, decision: 'kill' as const }],
    ['gate', { ...recorded, gateNumber: 4 }],
    ['review date', { ...recorded, reviewDate: '2027-01-01' }],
    ['snapshot', { ...recorded, snapshot: { ...recorded.snapshot!, ps: 0.9 } }],
    ['state before', { ...recorded, before: { stage: 'development' as const, gateNumber: 3, status: 'active' as const } }],
  ])('refuses a change to its %s', async (_field, body) => {
    const response = await patch(body);

    expect(response.status).toBe(409);
    expect(store.updates).toEqual([]);
  });

  it('saves a change to what can follow the decision: notes, attendees, a condition met', async () => {
    const body = { ...recorded, minutesSummary: 'Plant trial booked for March.', updatedAt: '2026-04-01T00:00:00.000Z' };

    const response = await patch(body);

    expect(response.status).toBe(200);
    expect(store.updates).toHaveLength(1);
  });

  it('saves a record it has not stored yet, as before', async () => {
    store.stored = null;

    const response = await patch(recorded);

    expect(response.status).toBe(200);
    expect(store.updates).toHaveLength(1);
  });
});
