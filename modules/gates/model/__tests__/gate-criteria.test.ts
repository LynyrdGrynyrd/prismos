import { describe, expect, it } from 'vitest';
import { criteriaFromLines, gateCriteria, goBlockedBy, isThreshold, mustMeetGaps, recordedCriteria, repeatedCriterion } from '../gate-criteria';
import { ShouldMeetCriterionSchema } from '../gate-review';

const TEMPLATES = { '3': { mustMeet: ['Prototype meets spec', 'Lead customer agreed'], shouldMeet: ['Margin target met', 'Team in place'] } };
const GATE_3 = TEMPLATES['3'];

describe('gateCriteria', () => {
  it("takes the gate's own from the portfolio settings, and none where none are set", () => {
    expect(gateCriteria('full', 3, TEMPLATES)).toEqual(GATE_3);
    expect(gateCriteria('full', 4, TEMPLATES)).toEqual({ mustMeet: [], shouldMeet: [] });
  });

  it("scores RAPID's fixed list and lets none of it block a Go", () => {
    expect(gateCriteria('rapid', 3, TEMPLATES)).toEqual({
      mustMeet: [],
      shouldMeet: ['Stage 2 tests: proof of concept, alpha and beta', 'Updated business case'],
    });
  });
});

describe('must-meets and a Go', () => {
  it('tells what is not answered from what is No', () => {
    expect(mustMeetGaps(GATE_3, { 'Lead customer agreed': false })).toEqual({
      unanswered: ['Prototype meets spec'],
      notMet: ['Lead customer agreed'],
    });
    expect(mustMeetGaps(GATE_3, { 'Prototype meets spec': true, 'Lead customer agreed': true })).toEqual({ unanswered: [], notMet: [] });
  });

  it('names the criterion that rules out a plain Go, and what is left to choose', () => {
    expect(goBlockedBy([])).toBeNull();
    expect(goBlockedBy(['Prototype meets spec'])).toBe(
      'Go needs every must-meet at Yes, and “Prototype meets spec” is No. Choose Conditional Go with a condition, Hold, Recycle or Kill.',
    );
    expect(goBlockedBy(['A', 'B'])).toContain('“A”, “B” are No.');
  });
});

it('stores every criterion the gate lists, in its order, and says which were left open', () => {
  expect(
    recordedCriteria(GATE_3, {
      mustMeet: { 'Lead customer agreed': false, 'Not on this gate': true },
      shouldMeet: { 'Team in place': 7 },
    }),
  ).toEqual({
    mustMeet: [{ criterion: 'Prototype meets spec', unanswered: true }, { criterion: 'Lead customer agreed', met: false }],
    shouldMeet: [{ criterion: 'Margin target met', unanswered: true }, { criterion: 'Team in place', score: 7 }],
  });
});

describe('a should-meet that states a threshold', () => {
  it.each(['PRISM score ≥ 65', 'MRL ≥ 4', 'Customer satisfaction ≥8/10', 'Payback <= 3 years', 'Unit cost < $4.50', 'Defects ≤ .5%', 'Margin >30%'])(
    'is a fact: %s',
    (criterion) => expect(isThreshold(criterion)).toBe(true),
  );

  it.each(['ECV positive', 'ECV comfortably above $0', 'Top 3 in its bucket', 'Shift from lab -> pilot planned', 'Team > budget'])(
    'is not one without a sign and a number: %s',
    (criterion) => expect(isThreshold(criterion)).toBe(false),
  );

  it('is stored as met or not, a judgment as its score', () => {
    const criteria = { mustMeet: [], shouldMeet: ['MRL ≥ 4', 'Team in place'] };
    expect(recordedCriteria(criteria, { mustMeet: {}, shouldMeet: { 'Team in place': 7, 'MRL ≥ 4': false } }).shouldMeet).toEqual([
      { criterion: 'MRL ≥ 4', met: false },
      { criterion: 'Team in place', score: 7 },
    ]);
  });

  it('is read back either way: a review recorded with a score keeps it', () => {
    expect(ShouldMeetCriterionSchema.parse({ criterion: 'MRL ≥ 4', score: 5 })).toEqual({ criterion: 'MRL ≥ 4', score: 5 });
    expect(ShouldMeetCriterionSchema.parse({ criterion: 'MRL ≥ 4', met: true })).toEqual({ criterion: 'MRL ≥ 4', met: true });
    expect(ShouldMeetCriterionSchema.safeParse({ criterion: 'MRL ≥ 4' }).success).toBe(false);
  });
});

it('reads criteria one to a line, without blanks, and finds a repeat', () => {
  expect(criteriaFromLines('  Margin target met \n\n Team in place\n')).toEqual(['Margin target met', 'Team in place']);
  expect(repeatedCriterion(['A', 'B', 'A'])).toBe('A');
  expect(repeatedCriterion(['A', 'B'])).toBeNull();
});
