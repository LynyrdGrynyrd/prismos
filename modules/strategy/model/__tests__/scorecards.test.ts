import { describe, expect, it } from 'vitest';
import { ScorecardRecordSchema } from '../scorecards';

const record = {
  id: 'scorecard-1',
  projectId: 'proj-1',
  kind: 'vbs-2023',
  gateNumber: 4,
  raters: [
    { id: 'gk-1', name: 'Ana Ruiz', role: 'gatekeeper', scores: { S1: 0, W6: 10 }, scoredAt: '2026-12-12T00:00:00.000Z' },
    { id: 'tm-1', name: 'Lee Park', role: 'team', scores: {}, scoredAt: '2026-12-12T00:00:00.000Z' },
  ],
  createdAt: '2026-12-12T00:00:00.000Z',
  updatedAt: '2026-12-12T00:00:00.000Z',
};

const issues = (data: unknown) =>
  ScorecardRecordSchema.safeParse(data).error?.issues.map((issue) => [issue.path.join('.'), issue.message]) ?? [];

describe('ScorecardRecordSchema (S-09)', () => {
  it('takes whole scores from 0 to 10 by item, and partial scoring', () => {
    expect(ScorecardRecordSchema.safeParse(record).success).toBe(true);
  });

  it('refuses a score outside 0-10 or between whole numbers, a blank name and an unknown role', () => {
    const [gatekeeper, team] = record.raters;
    expect(
      ScorecardRecordSchema.safeParse({ ...record, raters: [{ ...gatekeeper, scores: { S1: 11 } }, team] }).success,
    ).toBe(false);
    expect(ScorecardRecordSchema.safeParse({ ...record, raters: [{ ...gatekeeper, scores: { S1: 7.5 } }] }).success).toBe(false);
    expect(ScorecardRecordSchema.safeParse({ ...record, raters: [{ ...gatekeeper, name: ' ' }] }).success).toBe(false);
    expect(ScorecardRecordSchema.safeParse({ ...record, raters: [{ ...gatekeeper, role: 'observer' }] }).success).toBe(false);
  });

  it('refuses a rater id twice, a gate outside 1-5, and a VBS score on an item the VBS does not have', () => {
    const [gatekeeper] = record.raters;
    expect(issues({ ...record, raters: [gatekeeper, gatekeeper] })).toEqual([['raters', 'Each rater id once']]);
    expect(ScorecardRecordSchema.safeParse({ ...record, gateNumber: 6 }).success).toBe(false);
    expect(issues({ ...record, raters: [{ ...gatekeeper, scores: { S1: 8, X9: 4 } }] })).toEqual([
      ['raters.0.scores.X9', 'Not a VBS item'],
    ]);
  });

  it('scores a SPARK record on the seven SPARK criteria only (S-11)', () => {
    const [gatekeeper] = record.raters;
    const spark = { ...record, kind: 'spark-2025', raters: [{ ...gatekeeper, scores: { alignment: 8, ethics: 6 } }] };
    expect(ScorecardRecordSchema.safeParse(spark).success).toBe(true);
    expect(issues({ ...spark, raters: [{ ...gatekeeper, scores: { alignment: 8, S1: 4 } }] })).toEqual([
      ['raters.0.scores.S1', 'Not a SPARK item'],
    ]);
  });
});
