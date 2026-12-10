import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { moveQualificationStage, type CustomerQualification } from '@/modules/projects/model';
import { GateReviewRecordSchema, isGoDecision, type GateCondition, type GateReviewRecord } from '../gate-review';
import { conditionStatus, projectConditions } from '../gate-conditions';

function review(overrides: Partial<GateReviewRecord> = {}): GateReviewRecord {
  return {
    id: 'r1', projectId: 'p1', gateNumber: 3, reviewDate: '2026-02-24', attendees: [], deliverables: [],
    decision: 'go', rationale: 'Go after a full review.', mustMeet: [], shouldMeet: [],
    createdAt: '2026-02-24T10:00:00.000Z', updatedAt: '2026-02-24T10:00:00.000Z',
    ...overrides,
  };
}

function condition(overrides: Partial<GateCondition> = {}): GateCondition {
  return { id: 'c1', text: 'Plant trial at the converter', owner: 'Priya', dueDate: '2026-09-30', ...overrides };
}

const converter: CustomerQualification = { id: 'cq-1', customer: 'Converter', stage: 'lab-trial', trials: [] };
const linked = condition({ qualificationLink: { customerQualificationId: 'cq-1', stage: 'plant-trial' } });

describe('GateReviewRecordSchema', () => {
  it('rejects a Conditional Go with no condition', () => {
    expect(GateReviewRecordSchema.safeParse(review({ decision: 'conditional-go' })).success).toBe(false);
    expect(GateReviewRecordSchema.safeParse(review({ decision: 'conditional-go', conditions: [] })).success).toBe(false);
    expect(GateReviewRecordSchema.safeParse(review({ decision: 'conditional-go', conditions: [condition()] })).success).toBe(true);
  });

  it('keeps a Go without conditions valid', () => {
    expect(GateReviewRecordSchema.safeParse(review()).success).toBe(true);
  });
});

describe('isGoDecision', () => {
  it('counts Go and Conditional Go, nothing else', () => {
    expect(['go', 'conditional-go', 'kill', 'hold', 'recycle'].map((d) => isGoDecision(d as GateReviewRecord['decision']))).toEqual([
      true, true, false, false, false,
    ]);
  });
});

describe('conditionStatus', () => {
  const project = makeProject({ customerQualifications: [converter] });

  it('is open until the due date passes, then overdue', () => {
    expect(conditionStatus(condition(), project, '2026-09-29')).toBe('open');
    expect(conditionStatus(condition(), project, '2026-09-30')).toBe('open');
    expect(conditionStatus(condition(), project, '2026-10-01')).toBe('overdue');
  });

  it('is met once marked met, however late', () => {
    expect(conditionStatus(condition({ metAt: '2026-10-05T09:00:00.000Z' }), project, '2026-12-10')).toBe('met');
  });

  it('is met when the linked customer reaches the stage', () => {
    expect(conditionStatus(linked, project, '2026-12-10')).toBe('overdue');
    const atPlantTrial = makeProject({ customerQualifications: [moveQualificationStage(converter, 'plant-trial', '2026-12-10T09:00:00.000Z')] });
    expect(conditionStatus(linked, atPlantTrial, '2026-12-10')).toBe('met');
  });

  it('is not met when the customer skipped the stage', () => {
    const jumped = makeProject({ customerQualifications: [moveQualificationStage(converter, 'spec-approval', '2026-12-10T09:00:00.000Z')] });
    expect(conditionStatus(linked, jumped, '2026-12-10')).toBe('overdue');
  });

  it('counts a stage reached before the history was kept', () => {
    const legacy = makeProject({ customerQualifications: [{ ...converter, stage: 'spec-approval' }] });
    expect(conditionStatus(linked, legacy, '2026-12-10')).toBe('met');
  });

  it('goes by the due date when the linked customer is gone', () => {
    expect(conditionStatus(linked, makeProject({}), '2026-09-01')).toBe('open');
  });
});

describe('projectConditions', () => {
  it("lists the project's conditions, each from the latest review holding it", () => {
    const g3 = review({ id: 'g3', decision: 'conditional-go', conditions: [condition(), condition({ id: 'c2', text: 'Feedstock contract' })] });
    const g4 = review({
      id: 'g4', gateNumber: 4, decision: 'conditional-go', createdAt: '2026-11-01T10:00:00.000Z',
      conditions: [condition({ dueDate: '2027-01-31' })],
    });
    const other = review({ id: 'x', projectId: 'p2', decision: 'conditional-go', conditions: [condition({ id: 'c9' })] });

    const result = projectConditions([g4, other, g3], 'p1');
    expect(result.map(({ condition: c, review: r }) => [c.id, c.dueDate, r.id])).toEqual([
      ['c1', '2027-01-31', 'g4'],
      ['c2', '2026-09-30', 'g3'],
    ]);
  });
});
