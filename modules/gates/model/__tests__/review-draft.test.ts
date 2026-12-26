import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { GateCondition } from '../gate-review';
import {
  EMPTY_CONDITION_DRAFT,
  ReviewDraftSchema,
  conditionLinkOptions,
  decisionEffect,
  isDraftChanged,
  newReviewDraft,
  openRequired,
  restatedDraft,
  reviewDecision,
  reviewErrors,
  withTypedEntries,
  type ReviewContext,
  type ReviewDraft,
  withMustMeets,
} from '../review-draft';

/** In development after Gate 3: the review decides Gate 4, and Gate 5 follows. */
const project = makeProject({
  customerQualifications: [{ id: 'cq-1', customer: 'Converter', stage: 'lab-trial', trials: [] }],
});
const context: ReviewContext = {
  project,
  gate: 4,
  criteria: { mustMeet: ['Trials passed', 'Pilot in spec'], shouldMeet: ['Margin target met'] },
  carried: [],
  linkOptions: conditionLinkOptions(project),
};
const RATIONALE = 'Trials passed and the pilot batch is in spec.';
const ALL_MET = { 'Trials passed': true, 'Pilot in spec': true };
const draft = (overrides: Partial<ReviewDraft> = {}): ReviewDraft => ({
  ...newReviewDraft(project, 4, '2026-12-24'),
  decision: 'go',
  mustMeet: ALL_MET,
  rationale: RATIONALE,
  nextGateDate: '2027-06-01',
  ...overrides,
});
const typed = { ...EMPTY_CONDITION_DRAFT, text: 'Feedstock contract signed', owner: 'Ingrid', due: '2027-01-31' };
const errors = (d: ReviewDraft, c: Partial<ReviewContext> = {}) => [...reviewErrors(d, { ...context, ...c })];

describe('reviewErrors', () => {
  it('passes a Go with every must-meet at Yes, and a should-meet left blank', () => {
    expect(errors(draft())).toEqual([]);
  });

  it('lists what is missing in the order the form shows it', () => {
    const empty = { ...newReviewDraft(project, 4, ''), attendeeDraft: { name: 'B. Gatekeeper', role: '' } };
    expect(errors(empty)).toEqual([
      ['decision', 'Choose a decision'],
      ['rationale', 'Rationale is required'],
      ['review-date', 'Date is required'],
      ['attendee-role', 'Give the attendee a role'],
    ]);
    expect(errors({ ...empty, decision: 'conditional-go' }).map(([field]) => field)).toEqual([
      'must-meet', 'rationale', 'condition-text', 'next-gate-date', 'review-date', 'attendee-role',
    ]);
  });

  it('asks for every must-meet before the project passes the gate, but not before it stops', () => {
    const unanswered = { mustMeet: { 'Trials passed': true } };
    expect(errors(draft(unanswered))).toEqual([['must-meet', 'Answer Yes or No to each must-meet']]);
    expect(errors(draft({ ...unanswered, decision: 'kill', killReason: 'technical' }))).toEqual([]);
  });

  it('asks why on a Kill, right after the decision, and on no other', () => {
    expect(errors(draft({ decision: 'kill', rationale: '' })).map(([, message]) => message)).toEqual(['Choose a reason', 'Rationale is required']);
    expect(errors(draft({ decision: 'hold' }))).toEqual([]);
  });

  it('refuses a plain Go over a No, and takes a Conditional Go with a condition', () => {
    const mustMeet = { ...ALL_MET, 'Pilot in spec': false };
    expect(errors(draft({ mustMeet }))).toEqual([['decision', expect.stringContaining('“Pilot in spec” is No')]]);
    expect(errors(draft({ mustMeet, decision: 'conditional-go' }))).toEqual([['condition-text', 'Add at least one condition']]);
    expect(errors(draft({ mustMeet, decision: 'conditional-go', conditionDraft: typed }))).toEqual([]);
  });

  it('marks what is missing of a half-typed condition, even beside one already added', () => {
    const conditions: GateCondition[] = [{ id: 'c1', text: 'Second source', owner: 'Priya', dueDate: '2027-02-01' }];
    const conditional = (conditionDraft: typeof typed) => errors(draft({ decision: 'conditional-go', conditions, conditionDraft }));
    expect(conditional({ ...typed, due: '' })).toEqual([['condition-due', 'Set a due date']]);
    expect(conditional({ ...typed, owner: ' ' })).toEqual([['condition-owner', 'Name an owner']]);
    expect(conditional({ ...typed, text: '' })).toEqual([['condition-text', 'Say what has to be met']]);
    expect(conditional(EMPTY_CONDITION_DRAFT)).toEqual([]);
  });

  it('refuses the year 27, as a date field reads "27"', () => {
    const typo = '0027-01-31';
    const year = 'Enter a year from 2000 to 2099';
    expect(errors(draft({ decision: 'conditional-go', nextGateDate: typo, reviewDate: typo, conditionDraft: { ...typed, due: typo } }))).toEqual([
      ['condition-due', year], ['next-gate-date', year], ['review-date', year],
    ]);
  });

  it('takes a rationale of 20 characters, not counting spaces around it', () => {
    expect(errors(draft({ rationale: `  ${'x'.repeat(19)}  ` }))).toEqual([['rationale', 'Rationale must be at least 20 characters']]);
    expect(errors(draft({ rationale: 'x'.repeat(20) }))).toEqual([]);
  });

  it('holds a Go until each earlier condition is met, or restated under a Conditional Go', () => {
    const condition = { id: 'c1', text: 'Second source', owner: 'Priya', dueDate: '2026-06-30' };
    const carried = [{ condition, status: 'overdue' as const }];
    expect(errors(draft(), { carried }).map(([field]) => field)).toEqual(['carried']);
    expect(errors(draft(), { carried: [{ condition, status: 'met' }] })).toEqual([]);
    const restating = { ...restatedDraft(condition, []), due: '2027-01-31' };
    expect(errors(draft({ decision: 'conditional-go', conditionDraft: restating }), { carried })).toEqual([]);
    // Half restated, the missing date is the one thing to say.
    expect(errors(draft({ decision: 'conditional-go', conditionDraft: { ...restating, due: '' } }), { carried })).toEqual([['condition-due', 'Set a due date']]);
    expect(errors(draft({ decision: 'hold' }), { carried })).toEqual([]);
  });

  it('asks for the next gate date only on a Go that has a gate left', () => {
    expect(errors(draft({ nextGateDate: '' }))).toEqual([['next-gate-date', 'Next gate date is required']]);
    expect(errors(draft({ nextGateDate: '', decision: 'hold' }))).toEqual([]);
    expect(errors(draft({ nextGateDate: '' }), { gate: 5 })).toEqual([]);
  });
});

describe('withTypedEntries', () => {
  it('adds a condition, an attendee and a deliverable typed in full but never added', () => {
    const settled = withTypedEntries(
      draft({ conditionDraft: { ...typed, link: 'cq-1|plant-trial' }, attendeeDraft: { name: ' B. Gatekeeper ', role: 'Sponsor' }, deliverableDraft: ' Pilot report ' }),
      context.linkOptions,
      () => 'new',
    );
    expect(settled.conditions).toEqual([
      {
        id: 'cond-new',
        text: 'Feedstock contract signed',
        owner: 'Ingrid',
        dueDate: '2027-01-31',
        qualificationLink: { customerQualificationId: 'cq-1', stage: 'plant-trial' },
      },
    ]);
    expect(settled.conditionDraft).toEqual(EMPTY_CONDITION_DRAFT);
    expect(settled.attendees).toEqual([{ id: 'att-new', name: 'B. Gatekeeper', role: 'Sponsor', signedOff: false }]);
    expect(settled.deliverables.at(-1)).toEqual({ id: 'custom-new', label: 'Pilot report', required: false, complete: false });
  });

  it('keeps the id of a condition being restated', () => {
    const condition = { id: 'c9', text: 'Second source', owner: 'Priya', dueDate: '2026-06-30' };
    const settled = withTypedEntries(draft({ conditionDraft: { ...restatedDraft(condition, []), due: '2027-01-31' } }), [], () => 'new');
    expect(settled.conditions).toEqual([{ ...condition, dueDate: '2027-01-31' }]);
  });
});

describe('reviewDecision', () => {
  it('stores the criteria answered, the typed condition and the next gate date of a Conditional Go', () => {
    const recorded = reviewDecision(
      draft({ mustMeet: { ...ALL_MET, 'Pilot in spec': false }, shouldMeet: { 'Margin target met': 6 }, conditionDraft: typed }),
      'conditional-go',
      context,
      () => 'new',
    );
    expect(recorded).toMatchObject({
      projectId: project.id,
      decision: 'conditional-go',
      mustMeet: [{ criterion: 'Trials passed', met: true }, { criterion: 'Pilot in spec', met: false }],
      shouldMeet: [{ criterion: 'Margin target met', score: 6 }],
      conditions: [{ text: 'Feedstock contract signed', owner: 'Ingrid', dueDate: '2027-01-31' }],
      nextGateDate: '2027-06-01',
    });
    for (const key of ['returnStage', 'supplyCheck', 'ecoCheck', 'lcaStatus', 'minutesSummary']) expect(recorded).not.toHaveProperty(key);
  });

  it('keeps only what belongs to the decision taken', () => {
    const recycle = reviewDecision(draft({ conditionDraft: typed, returnStage: 'scoping' }), 'recycle', context, () => 'new');
    expect(recycle).toMatchObject({ returnStage: 'scoping' });
    expect(recycle).not.toHaveProperty('conditions');
    expect(recycle).not.toHaveProperty('nextGateDate');
  });

  it('stores the reason of a Kill, and none on a Go it was picked before', () => {
    const picked = draft({ killReason: 'licensed-out' });
    expect(reviewDecision(picked, 'kill', context, () => 'new').killReason).toBe('licensed-out');
    expect(reviewDecision(picked, 'go', context, () => 'new')).not.toHaveProperty('killReason');
  });
});

it('opens a draft kept before a Kill took a reason', () => {
  const { killReason: _killReason, ...kept } = draft({ decision: 'kill' });
  expect(ReviewDraftSchema.parse(kept)).toEqual({ ...kept, killReason: null });
});

it('counts a draft as changed until every entry is undone', () => {
  const initial = newReviewDraft(project, 4, '2026-12-24');
  expect(isDraftChanged(initial, initial)).toBe(false);
  expect(isDraftChanged({ ...initial, attendeeDraft: { name: 'A', role: '' } }, initial)).toBe(true);
  expect(isDraftChanged({ ...initial, attendeeDraft: { name: '', role: '' } }, initial)).toBe(false);
});

it('names the required deliverables left open', () => {
  const { deliverables } = newReviewDraft(project, 4, '2026-12-24');
  const [first, ...rest] = deliverables;
  expect(openRequired([{ ...first!, complete: true }, ...rest, { id: 'x', label: 'Extra', required: false, complete: false }])).toEqual([
    'Test plan',
    'Market launch plan',
    'Updated financial projections',
  ]);
});

it('says where a decision left the project', () => {
  const at = { stage: 'development' as const, gateNumber: 3 };
  expect(decisionEffect('go', { ...at, status: 'active' }, 'full')).toBe('Now in Development.');
  expect(decisionEffect('recycle', { ...at, status: 'active' }, 'full')).toBe('Back to Development.');
  expect(decisionEffect('kill', { ...at, status: 'killed' }, 'full')).toBe('Project killed.');
  expect(decisionEffect('kill', { ...at, status: 'killed', killReason: 'market' }, 'full')).toBe('Project killed.');
  expect(decisionEffect('kill', { ...at, status: 'killed', killReason: 'licensed-out' }, 'full')).toBe('Project licensed out.');
  expect(decisionEffect('kill', { ...at, status: 'killed', killReason: 'spun-out' }, 'full')).toBe('Project spun out.');
  expect(decisionEffect('hold', { ...at, status: 'on-hold' }, 'full')).toBe('Project on hold.');
  expect(decisionEffect('go', { ...at, status: 'completed' }, 'td')).toBe('Project complete.');
});

it('takes back a Go only when a must-meet is No', () => {
  const criteria = { mustMeet: ['Trials passed', 'Pilot in spec'], shouldMeet: [] };
  const go = { ...newReviewDraft(project, 4, '2026-12-24'), decision: 'go' as const };
  expect(withMustMeets(go, criteria, { 'Trials passed': true }).decision).toBe('go');
  expect(withMustMeets(go, criteria, { 'Trials passed': true, 'Pilot in spec': false }).decision).toBeNull();
});
