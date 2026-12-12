import { describe, expect, it } from 'vitest';
import { KeyResultSchema, ObjectiveSchema, keyResultProgress, objectiveProgress, objectivesFromLegacyOkrs, progressPercent } from '../objectives';

const kr = (baseline: number | null, target: number | null, current: number | null) => ({ baseline, target, current });

describe('keyResultProgress', () => {
  it('measures the share of the way from baseline to target', () => {
    expect(keyResultProgress(kr(8, 25, 14))).toBeCloseTo(6 / 17);
  });

  it('works the same when the target is below the baseline', () => {
    // Median sample-to-first-order, 14 months down to 9: at 12 it is 2 of 5 months along.
    expect(keyResultProgress(kr(14, 9, 12))).toBeCloseTo(0.4);
  });

  it('is null until baseline, target and current are all set', () => {
    expect(keyResultProgress(kr(null, 25, 14))).toBeNull();
    expect(keyResultProgress(kr(8, null, 14))).toBeNull();
    expect(keyResultProgress(kr(8, 25, null))).toBeNull();
  });

  it('is null when the target equals the baseline', () => {
    expect(keyResultProgress(kr(5, 5, 7))).toBeNull();
  });

  it('stays between 0 and 1', () => {
    expect(keyResultProgress(kr(0, 10, 15))).toBe(1);
    expect(keyResultProgress(kr(0, 10, -3))).toBe(0);
    expect(keyResultProgress(kr(14, 9, 16))).toBe(0);
  });
});

describe('objectiveProgress', () => {
  it('averages the measured key results and counts them', () => {
    const { progress, measured } = objectiveProgress({
      keyResults: [
        { id: 'a', title: 'A', unit: '%', dueDate: null, ...kr(0, 10, 5) },
        { id: 'b', title: 'B', unit: '%', dueDate: null, ...kr(0, 4, 4) },
        { id: 'c', title: 'C', unit: '', dueDate: null, ...kr(null, null, null) },
      ],
    });
    expect(progress).toBeCloseTo(0.75);
    expect(measured).toBe(2);
  });

  it('is null when no key result is measured', () => {
    expect(objectiveProgress({ keyResults: [] })).toEqual({ progress: null, measured: 0 });
  });
});

describe('progressPercent', () => {
  it('shows a whole percent rounded down, so only a finished result reads 100%, without float error', () => {
    expect([0.29, 0.455, 0.999, 1, 0].map(progressPercent)).toEqual([29, 45, 99, 100, 0]);
  });
});

describe('objectivesFromLegacyOkrs', () => {
  const now = '2026-12-12T00:00:00.000Z';

  it('keeps each objective id, so project links still match, and numbers the key results', () => {
    const [objective] = objectivesFromLegacyOkrs(
      [{ id: 'okr-electrify', objective: 'Win electrification programs', keyResults: ['Two Tier 1 approvals', '  ', 'Three parts converted'] }],
      'portfolio-1',
      now,
    );
    expect(objective).toEqual({
      id: 'okr-electrify',
      portfolioId: 'portfolio-1',
      title: 'Win electrification programs',
      owner: '',
      period: '',
      sortOrder: 0,
      keyResults: [
        { id: 'okr-electrify-kr-1', title: 'Two Tier 1 approvals', unit: '', baseline: null, target: null, current: null, dueDate: null },
        { id: 'okr-electrify-kr-2', title: 'Three parts converted', unit: '', baseline: null, target: null, current: null, dueDate: null },
      ],
      createdAt: now,
      updatedAt: now,
    });
    expect(ObjectiveSchema.safeParse(objective).success).toBe(true);
  });

  it('orders objectives as they came and names a blank one by its id, or by its place when that is blank too', () => {
    const objectives = objectivesFromLegacyOkrs(
      [
        { id: 'okr-a', objective: 'First', keyResults: [] },
        { id: 'okr-b', objective: ' ', keyResults: [] },
        { id: ' ', objective: '', keyResults: [] },
      ],
      'portfolio-1',
      now,
    );
    expect(objectives.map((o) => [o.id, o.title, o.sortOrder])).toEqual([
      ['okr-a', 'First', 0],
      ['okr-b', 'okr-b', 1],
      [' ', 'Objective 3', 2],
    ]);
    expect(objectives.every((o) => ObjectiveSchema.safeParse(o).success)).toBe(true);
  });
});

describe('the record schemas', () => {
  const keyResult = { id: 'kr-1', title: 'Grades approved', unit: 'grades', baseline: 0, target: 2, current: 1, dueDate: '2027-06-30' };

  it('takes a due date only as a real YYYY-MM-DD day', () => {
    expect(KeyResultSchema.safeParse(keyResult).success).toBe(true);
    for (const dueDate of ['2027-13-45', '2027-02-30', '06/30/2027', '']) {
      expect(KeyResultSchema.safeParse({ ...keyResult, dueDate }).success, dueDate).toBe(false);
    }
  });

  it('refuses an objective that repeats a key result id', () => {
    const objective = objectivesFromLegacyOkrs([{ id: 'okr-a', objective: 'A', keyResults: ['One'] }], 'portfolio-1', '2026-12-12T00:00:00.000Z')[0]!;
    expect(ObjectiveSchema.safeParse(objective).success).toBe(true);
    expect(ObjectiveSchema.safeParse({ ...objective, keyResults: [keyResult, { ...keyResult, title: 'Again' }] }).success).toBe(false);
  });
});
