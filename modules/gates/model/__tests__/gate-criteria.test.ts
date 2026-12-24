import { describe, expect, it } from 'vitest';
import { answeredCriteria, criteriaFromLines, gateCriteria, goBlockedBy, mustMeetGaps, repeatedCriterion } from '../gate-criteria';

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

it('stores only the answers given, in the order the gate lists them', () => {
  expect(
    answeredCriteria(GATE_3, {
      mustMeet: { 'Lead customer agreed': false, 'Prototype meets spec': true, 'Not on this gate': true },
      shouldMeet: { 'Team in place': 7 },
    }),
  ).toEqual({
    mustMeet: [{ criterion: 'Prototype meets spec', met: true }, { criterion: 'Lead customer agreed', met: false }],
    shouldMeet: [{ criterion: 'Team in place', score: 7 }],
  });
});

it('reads criteria one to a line, without blanks, and finds a repeat', () => {
  expect(criteriaFromLines('  Margin target met \n\n Team in place\n')).toEqual(['Margin target met', 'Team in place']);
  expect(repeatedCriterion(['A', 'B', 'A'])).toBe('A');
  expect(repeatedCriterion(['A', 'B'])).toBeNull();
});
