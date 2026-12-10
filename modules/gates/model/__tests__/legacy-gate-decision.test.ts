import { describe, expect, it } from 'vitest';
import { GateReviewRecordSchema } from '../gate-review';
import {
  fromLegacyGateDecision,
  LegacyGateDecisionSchema,
  reviewsFromLegacyProjects,
  type LegacyGateDecision,
} from '../legacy-gate-decision';

const FULL: LegacyGateDecision = {
  id: 'gd-x-g3',
  projectId: 'proj-x',
  gate: 3,
  date: '2025-08-15',
  decision: 'go',
  mustMeetCriteria: [{ criterion: 'Prototype meets spec', met: true, notes: 'bench data' }],
  shouldMeetCriteria: [{ criterion: 'ECV above hurdle', score: 8 }],
  resourcesCommitted: true,
  committedFTEs: 8,
  committedBudget: 1_800_000,
  notes: 'Approved for Development.',
  ecvSnapshot: {
    gateNumber: 3,
    capturedAt: '2025-08-15T14:00:00Z',
    ecv: 1_791_000,
    formulaVariant: 'gate-specific',
    inputs: {
      payoff: 14_290_000,
      probabilityCommercialSuccess: 0.65,
      probabilityValidationSuccess: 0.85,
      probabilityDevelopmentSuccess: 0.7,
      probabilityFeasibilitySuccess: 1,
      commercializationCost: 2_200_000,
      validationCost: 900_000,
      devCost: 1_800_000,
      feasibilityCost: 250_000,
    },
  },
  prismEvaluationId: 'eval-x',
  decidedBy: 'Portfolio Review Board',
};

describe('fromLegacyGateDecision (G-01)', () => {
  it('maps every field of a legacy decision onto a valid review', () => {
    const review = fromLegacyGateDecision('proj-x', FULL);
    expect(review).toEqual({
      id: 'gr-legacy-proj-x-gd-x-g3',
      projectId: 'proj-x',
      gateNumber: 3,
      reviewDate: '2025-08-15',
      attendees: [],
      deliverables: [],
      decision: 'go',
      rationale: 'Approved for Development.',
      mustMeet: [{ criterion: 'Prototype meets spec', met: true, notes: 'bench data' }],
      shouldMeet: [{ criterion: 'ECV above hurdle', score: 8 }],
      resourcesCommitted: true,
      committedFtes: 8,
      committedBudget: 1_800_000,
      decidedBy: 'Portfolio Review Board',
      prismEvaluationId: 'eval-x',
      snapshot: { ...FULL.ecvSnapshot, ps: null, prismScore: null, pi: null, resourcesRemaining: null },
      createdAt: '2025-08-15T00:00:00.000Z',
      updatedAt: '2025-08-15T00:00:00.000Z',
    });
    expect(GateReviewRecordSchema.parse(review)).toEqual(review);
  });

  it('names the decision when the notes are blank, and leaves absent fields absent', () => {
    const bare = LegacyGateDecisionSchema.parse({
      id: 'gd-y', projectId: 'proj-y', gate: 2, date: '2025-02-01', decision: 'recycle',
      mustMeetCriteria: [], shouldMeetCriteria: [], resourcesCommitted: false, notes: '  ',
    });
    const review = fromLegacyGateDecision('proj-y', bare);
    expect(review.rationale).toBe('Recycle');
    for (const key of ['committedFtes', 'committedBudget', 'decidedBy', 'prismEvaluationId', 'snapshot']) {
      expect(review).not.toHaveProperty(key);
    }
  });

  it('gives the same review, id included, each time it converts the same decision', () => {
    expect(fromLegacyGateDecision('proj-x', FULL)).toEqual(fromLegacyGateDecision('proj-x', FULL));
  });

  it('keeps two decisions at the same gate and date apart', () => {
    const again: LegacyGateDecision = { ...FULL, id: 'gd-x-g3-again', decision: 'hold', notes: 'Second look.' };
    const reviews = reviewsFromLegacyProjects([{ id: 'proj-x', gateDecisions: [FULL, again] }], []);
    expect(reviews.map((review) => review.decision)).toEqual(['go', 'hold']);
  });

  it('dates a decision with an unreadable date before every review, so a later review stays the latest', () => {
    const review = fromLegacyGateDecision('proj-x', { ...FULL, date: 'TBD' });
    expect(review).toMatchObject({ reviewDate: 'TBD', createdAt: '1970-01-01T00:00:00.000Z', updatedAt: '1970-01-01T00:00:00.000Z' });
  });
});
