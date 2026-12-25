import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { PrismProject } from '../prism-project';
import { EVEN_PROBABILITIES } from '../new-project';
import { noRank, piStanding, remainingText } from '../pi-ranking';

const withFinancials = (financials: Partial<PrismProject['financials']>, project: Partial<PrismProject> = {}) => {
  const base = makeProject(project);
  return { ...base, financials: { ...base.financials, ...financials } };
};

describe('noRank', () => {
  it('is null for a PI in dollars that rests on what someone entered', () => {
    expect(noRank(makeProject())).toBeNull();
  });

  it('says why a project has no ECV, in the words every screen uses', () => {
    expect(noRank(withFinancials({ ecv: null }, { stage: 'discovery', gateNumber: 1 }))).toEqual({ kind: 'no-ecv', reason: 'Too early at Gate 1' });
    expect(noRank(withFinancials({ ecv: null, cashFlows: [] }))).toEqual({ kind: 'no-ecv', reason: 'Needs a cash flow' });
  });

  it('keeps person-days out of a ranking in dollars', () => {
    expect(noRank(withFinancials({ resourcesRemainingUnit: 'person-days' }))).toEqual({ kind: 'person-days', reason: 'Counted in person-days, not dollars' });
  });

  it('does not rank a project whose stage under way has outspent its estimate: the rest of it would count as free', () => {
    // The fixture is in Development, estimated at $600K.
    expect(noRank(withFinancials({ actualCostByStage: { development: 600_000 } }))).toBeNull();
    expect(noRank(withFinancials({ actualCostByStage: { development: 600_001 } }))).toEqual({
      kind: 'over-estimate',
      reason: 'Development is over its estimate',
    });
    // A finished stage has nothing left to count.
    expect(noRank(withFinancials({ actualCostByStage: { 'business-case': 900_000 } }))).toBeNull();
  });

  it('does not rank a project whose costs nobody has entered first, as fully paid', () => {
    const none = { devCost: 0, validationCost: 0, commercializationCost: 0, feasibilityCost: 0, resourcesRemaining: 0 };
    const unknown = withFinancials({ ...none, ecv: 3_000_000 });
    expect(piStanding(unknown)).toMatchObject({ order: null, noRank: { kind: 'no-costs', reason: 'Costs not entered' } });
    expect(remainingText(unknown)).toBe('—');
  });

  // Clearing two estimates took a project's PI from 1.30 to 4.01, and a budget run funded it.
  it.each<[string, number, Partial<PrismProject['financials']>]>([
    ['Testing cost not entered', 3, { validationCost: 0 }],
    ['Testing and Launch costs not entered', 3, { validationCost: 0, commercializationCost: 0 }],
    ['Feasibility, Development and Testing costs not entered', 2, { feasibilityCost: 0, devCost: 0, validationCost: 0 }],
    ['Costs not entered', 4, { validationCost: 0, commercializationCost: 0 }],
    ['Launch cost not entered', 5, { commercializationCost: 0 }],
  ])('names what is blank among the costs the gate counts: %s', (reason, gateNumber, blank) => {
    const stage = ({ 2: 'business-case', 3: 'development', 4: 'testing', 5: 'launch' } as const)[gateNumber]!;
    const project = withFinancials(blank, { stage, gateNumber });
    expect(piStanding(project)).toMatchObject({ order: null, noRank: { kind: 'no-costs', reason } });
    // Entered as $0, the same costs are an answer.
    const zeroCosts = Object.keys(blank) as NonNullable<PrismProject['financials']['zeroCosts']>;
    expect(noRank(withFinancials({ ...blank, zeroCosts }, { stage, gateNumber }))).toBeNull();
  });

  it('asks nothing of a stage the gate no longer counts, and ranks a project that has paid for the rest first', () => {
    expect(noRank(withFinancials({ devCost: 0, validationCost: 0 }, { stage: 'launch', gateNumber: 5 }))).toBeNull();
    const paid = withFinancials({ resourcesRemaining: 0, actualCostByStage: { development: 600_000, testing: 700_000, launch: 500_000 } });
    expect(piStanding(paid)).toMatchObject({ order: Infinity, noRank: null });
    expect(remainingText(paid)).toBe('$0');
    // A launched product has nothing left to pay, whatever was entered.
    expect(remainingText(withFinancials({ commercializationCost: 0, resourcesRemaining: 0 }, { stage: 'post-launch', gateNumber: 5 }))).toBe('$0');
  });

  it('does not rank on the 50% chances a new project starts with, unless someone entered them', () => {
    expect(noRank(withFinancials(EVEN_PROBABILITIES))).toEqual({ kind: 'chances-not-entered', reason: 'Chances of success not entered' });
    expect(noRank(withFinancials({ ...EVEN_PROBABILITIES, probabilitiesSetAt: '2026-01-01T00:00:00.000Z' }))).toBeNull();
    expect(noRank(withFinancials({ ...EVEN_PROBABILITIES, probabilityCommercialSuccess: 0.6 }))).toBeNull();
  });
});
