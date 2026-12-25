import { describe, expect, it } from 'vitest';
import { CustomerQualificationSchema, type CustomerQualification } from '../prism-project';
import { moveQualificationStage, newQualification, qualificationStepStatus, stagesSkippedBy } from '../qualification-history';

const T1 = '2026-06-01T09:00:00.000Z';
const T2 = '2026-07-01T09:00:00.000Z';
const T3 = '2026-08-01T09:00:00.000Z';

const fresh: CustomerQualification = {
  id: 'cq-1',
  customer: 'Pouch Converter',
  stage: 'sample-request',
  trials: [],
  stageHistory: [{ stage: 'sample-request', at: T1, skipped: false }],
};

describe('newQualification', () => {
  it('starts the customer at sample request, reached now, with no trials', () => {
    const added = { id: 'cq-1', ...newQualification('Pouch Converter', T1) };

    expect(added).toEqual(fresh);
    expect(CustomerQualificationSchema.parse(added)).toEqual(added);
    expect(qualificationStepStatus(added, 'sample-request')).toBe('reached');
    expect(stagesSkippedBy(added, 'lab-trial')).toEqual([]);
  });
});

describe('moveQualificationStage', () => {
  it('records the two steps a jump passes over as skipped', () => {
    const moved = moveQualificationStage(fresh, 'spec-approval', T2);

    expect(moved.stage).toBe('spec-approval');
    expect(moved.stageHistory).toEqual([
      { stage: 'sample-request', at: T1, skipped: false },
      { stage: 'lab-trial', at: T2, skipped: true },
      { stage: 'plant-trial', at: T2, skipped: true },
      { stage: 'spec-approval', at: T2, skipped: false },
    ]);
    expect(qualificationStepStatus(moved, 'lab-trial')).toBe('skipped');
    expect(qualificationStepStatus(moved, 'spec-approval')).toBe('reached');
    expect(qualificationStepStatus(moved, 'first-order')).toBe('not-reached');
  });

  it('skips nothing on a one-step move', () => {
    expect(stagesSkippedBy(fresh, 'lab-trial')).toEqual([]);
    expect(moveQualificationStage(fresh, 'lab-trial', T2).stageHistory?.filter((step) => step.skipped)).toEqual([]);
  });

  it('keeps the history on a move back, and a stage reached once stays reached', () => {
    const atPlant = moveQualificationStage(moveQualificationStage(fresh, 'lab-trial', T2), 'plant-trial', T2);
    const back = moveQualificationStage(atPlant, 'sample-request', T3);

    expect(back.stageHistory).toHaveLength(4);
    expect(back.stageHistory?.slice(0, 3)).toEqual(atPlant.stageHistory);
    expect(qualificationStepStatus(back, 'plant-trial')).toBe('reached');
    expect(stagesSkippedBy(back, 'spec-approval')).toEqual([]);
  });

  it('counts a skipped stage as reached once the customer gets to it', () => {
    const jumped = moveQualificationStage(fresh, 'plant-trial', T2);
    const lab = moveQualificationStage(jumped, 'lab-trial', T3);

    expect(qualificationStepStatus(jumped, 'lab-trial')).toBe('skipped');
    expect(qualificationStepStatus(lab, 'lab-trial')).toBe('reached');
  });

  it('changes nothing when the stage is the current one', () => {
    expect(moveQualificationStage(fresh, 'sample-request', T2)).toBe(fresh);
  });
});

describe('a record saved before the history was kept', () => {
  const legacy: CustomerQualification = { id: 'cq-2', customer: 'Brand Owner', stage: 'plant-trial', trials: [] };

  it('counts every stage up to the current one as reached', () => {
    expect(qualificationStepStatus(legacy, 'sample-request')).toBe('reached');
    expect(qualificationStepStatus(legacy, 'plant-trial')).toBe('reached');
    expect(qualificationStepStatus(legacy, 'spec-approval')).toBe('not-reached');
  });

  it('gets those stages, with no time, on its first move', () => {
    expect(moveQualificationStage(legacy, 'first-order', T2).stageHistory).toEqual([
      { stage: 'sample-request', skipped: false },
      { stage: 'lab-trial', skipped: false },
      { stage: 'plant-trial', skipped: false },
      { stage: 'spec-approval', at: T2, skipped: true },
      { stage: 'first-order', at: T2, skipped: false },
    ]);
  });
});
