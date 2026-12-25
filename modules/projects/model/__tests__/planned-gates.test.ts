import { describe, expect, it } from 'vitest';
import { plannedGateDates } from '../planned-gates';
import { gatesAhead } from '../stage-gate-map';

describe('gatesAhead', () => {
  it.each([
    ['full', 'discovery', [1, 2, 3, 4, 5]],
    ['full', 'business-case', [3, 4, 5]],
    ['full', 'launch', []],
    ['lite', 'scoping', [3, 5]],
    ['xpress', 'development', []],
    ['td', 'business-case', [3, 4]],
    ['td', 'testing', []],
  ] as const)('%s in %s: %j', (variant, stage, gates) => {
    expect(gatesAhead(variant, stage)).toEqual(gates);
  });
});

describe('plannedGateDates', () => {
  const at = { processVariant: 'full', stage: 'development' } as const;

  it('takes the entered dates, drops an emptied one and keeps the plan of a passed gate', () => {
    expect(plannedGateDates({ '3': '2026-01-15', '4': '2026-06-01', '5': '2027-01-01' }, { 4: '2026-07-01', 5: '' }, at)).toEqual({
      '3': '2026-01-15',
      '4': '2026-07-01',
    });
  });

  it('drops a date for a gate the process does not hold, which would count as late for good', () => {
    expect(plannedGateDates({ '4': '2026-06-01', '5': '2027-01-01' }, { 5: '2027-02-01' }, { processVariant: 'lite', stage: 'development' })).toEqual({
      '5': '2027-02-01',
    });
  });

  it('is absent when no date is left', () => {
    expect(plannedGateDates({ '4': '2026-06-01' }, { 4: '', 5: '' }, at)).toBeUndefined();
    expect(plannedGateDates(undefined, {}, at)).toBeUndefined();
  });
});
