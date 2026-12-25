import { describe, expect, it } from 'vitest';
import { MATERIALS_PROJECTS } from '@/composition/demo/demo-materials';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { deriveFinancials } from '@/modules/projects/model';
import { gateSnapshot } from '../decision-outcome';
import { formatSpan, gateAsk, gateNumbers, gateValueNote, measuredAnswers, recordedNumbers } from '../gate-numbers';
import type { GateReviewRecord } from '../gate-review';

/** Robo-Picker's inputs, in development after Gate 3: S 8M, Pc 0.6, Pd 0.625, Pv 0.8; D 600K, V 700K, C 500K. */
const project = makeProject({ financials: { ...makeProject().financials, discountRate: 0 } });
const TODAY = '2026-12-24';
const terms = (p = project, gate = 4) => Object.fromEntries(gateNumbers(p, gate).map(({ term, value }) => [term, value]));

describe('gateNumbers', () => {
  it("puts today's ECV and PI beside the gate's", () => {
    // Gate 4: 8M × 0.6 × 0.8 − 500K × 0.8 − 700K = $2.74M, over the $1.2M still to spend.
    expect(terms()).toMatchObject({ 'ECV today': '$1.1M', 'ECV (Gate 4)': '$2.7M', 'PI today': '0.62', 'PI (Gate 4)': '2.28' });
  });

  it('gives no PI at a later gate in person-days, which are entered as of today', () => {
    const inDays = { ...project, financials: { ...project.financials, resourcesRemainingUnit: 'person-days' as const, resourcesRemaining: 400 } };
    expect(terms(inDays)).toMatchObject({ 'PI today': expect.stringMatching(/^\d/), 'PI (Gate 4)': '—' });
  });

  it('shows one ECV where today is the same gate, or the project has stopped', () => {
    expect(terms(project, 3)).not.toHaveProperty('ECV today');
    expect(terms({ ...project, status: 'killed' })).not.toHaveProperty('ECV today');
  });

  it('says why there is no ECV, once', () => {
    const early = makeProject({ stage: 'scoping', gateNumber: 1 });
    expect(terms(early, 2)).toMatchObject({ 'ECV today': 'Too early at Gate 1', 'PI today': '—' });
    const unpriced = makeProject({ financials: { ...makeProject().financials, cashFlows: [] } });
    expect(terms(unpriced)).toMatchObject({ 'ECV (Gate 4)': 'Needs a cash flow' });
    expect(terms(unpriced)).not.toHaveProperty('ECV today');
  });
});

describe('measuredAnswers', () => {
  const asked = (shouldMeet: string[], p = project, gate = 4) => measuredAnswers(p, gate, { mustMeet: [], shouldMeet });
  const scored = MATERIALS_PROJECTS.find(({ id }) => id === 'proj-long-glass-pp')!; // 59.6, Ps 48%, MRL 3

  it('answers a threshold from the number the page shows', () => {
    expect(asked(['PRISM score ≥ 65', 'PRISM score ≥ 59.6', 'PRISM Ps ≥ 48%', 'MRL ≥ 4', 'MRL >= 3', 'TRL < 9'], scored)).toEqual({
      'PRISM score ≥ 65': { met: false, value: '59.6' },
      'PRISM score ≥ 59.6': { met: true, value: '59.6' },
      'PRISM Ps ≥ 48%': { met: true, value: '48%' },
      'MRL ≥ 4': { met: false, value: '3' },
      'MRL >= 3': { met: true, value: '3' },
      'TRL < 9': { met: true, value: String(scored.trl) },
    });
  });

  it("reads the ECV and PI at the gate under review", () => {
    expect(asked(['ECV > $0', 'PI ≥ 2.28', 'PI > 2.28'])).toEqual({
      'ECV > $0': { met: true, value: '$2.7M' },
      'PI ≥ 2.28': { met: true, value: '2.28' },
      'PI > 2.28': { met: false, value: '2.28' },
    });
  });

  it('leaves the ECV and PI to a person while a cost they count is blank, and until then only', () => {
    const blank = { ...project, financials: { ...project.financials, validationCost: 0 } };
    expect(asked(['ECV > $0', 'PI ≥ 1'], blank)).toEqual({});
    expect(asked(['ECV > $0'], { ...blank, financials: { ...blank.financials, zeroCosts: ['validationCost'] } })).toHaveProperty(['ECV > $0']);
    // At Gate 5 the Testing cost is behind.
    expect(asked(['ECV > $0'], blank, 5)).toHaveProperty(['ECV > $0']);
  });

  it('leaves to a person what it has no number for, and words it does not know', () => {
    expect(asked(['PRISM score ≥ 65', 'MRL ≥ 4', 'ECV > $1M', 'ECV comfortably above $0', 'VoC research conducted (≥10 customers)'])).toEqual({});
  });
});

describe('gateValueNote', () => {
  it('explains the step from the chance and the money in between', () => {
    expect(gateValueNote(project, 4)).toBe(
      '$1.1M today. $2.7M at Gate 4, once Development has succeeded and its remaining $600K is spent; that is a 63% chance.',
    );
  });

  it('explains it with numbers that add up, at every gate', () => {
    // Today = chance × the ECV at the gate − the money in between.
    for (const [stage, gateNumber, chance, spend] of [
      ['business-case', 2, 0.8, 100_000],
      ['development', 3, 0.625, 600_000],
      ['testing', 4, 0.8, 700_000],
    ] as const) {
      const at = { ...project, stage, gateNumber };
      const today = deriveFinancials(at).ecv!;
      const next = deriveFinancials(at, gateNumber + 1).ecv!;
      expect(chance * next - spend, stage).toBeCloseTo(today, 4);
      expect(gateValueNote(at, gateNumber + 1), stage).toContain(`that is a${chance === 0.8 ? 'n' : ''} ${Math.round(chance * 100)}% chance.`);
    }
  });

  it('leaves the money out once it is spent, and the chance out once it is certain', () => {
    const spent = { ...project, financials: { ...project.financials, actualCostByStage: { development: 600_000 } } };
    expect(gateValueNote(spent, 4)).toBe('$1.7M today. $2.7M at Gate 4, once Development has succeeded; that is a 63% chance.');
    const certain = { ...project, financials: { ...project.financials, probabilityDevelopmentSuccess: 1 } };
    expect(gateValueNote(certain, 4)).toBe('$2.1M today. $2.7M at Gate 4, once Development has finished and its remaining $600K is spent.');
  });

  it('adds up the money of every stage between, where a process holds no gate after the first', () => {
    // Lite goes from Development to Gate 5: both chances, 0.625 × 0.8, and both costs, $600K and $700K.
    const lite = { ...project, processVariant: 'lite' as const };
    expect(gateValueNote(lite, 5)).toBe('$1.1M today. $4.3M at Gate 5, once Development and Testing have succeeded and their remaining $1.3M is spent; that is a 50% chance.');
  });

  it('says nothing where the two are the same, or either has none', () => {
    expect(gateValueNote(project, 3)).toBeNull();
    expect(gateValueNote(makeProject({ stage: 'scoping', gateNumber: 1 }), 2)).toBeNull();
    expect(gateValueNote({ ...project, trackType: 'ai-adoption', processVariant: 'rapid' }, 4)).toBeNull();
  });
});

describe('gateAsk', () => {
  it('asks for the money and the time of the stage the Go opens', () => {
    const planned = { ...project, nextGateDate: '2027-01-10', projectedGateDates: { '5': '2027-07-10' } };
    expect(gateAsk(planned, 4, TODAY)).toEqual({ stages: ['testing'], money: 700_000, nextGate: 5, until: '2027-07-10', days: 181 });
  });

  it('runs to the launch where no gate is left', () => {
    const testing = { ...project, stage: 'testing' as const, gateNumber: 4, targetLaunchDate: '2027-09-15' };
    expect(gateAsk(testing, 5, TODAY)).toMatchObject({ stages: ['launch'], money: 500_000, nextGate: null, until: '2027-09-15' });
  });

  it("counts every stage up to a Lite project's next gate, less what was spent", () => {
    const lite = {
      ...project,
      processVariant: 'lite' as const,
      stage: 'business-case' as const,
      gateNumber: 1,
      financials: { ...project.financials, actualCostByStage: { development: 100_000 } },
    };
    expect(gateAsk(lite, 3, TODAY)).toMatchObject({ stages: ['development', 'testing'], money: 1_200_000, nextGate: 5, until: null, days: null });
  });

  it('gives no figure for a stage with no cost entered, and no ask where a Go opens no stage', () => {
    expect(gateAsk({ ...project, stage: 'discovery', gateNumber: 1 }, 1, TODAY)).toMatchObject({ stages: ['scoping'], money: null, nextGate: 2 });
    expect(gateAsk({ ...project, processVariant: 'td' }, 4, TODAY)).toBeNull();
  });

  it('asks nothing for a project past its last gate, or stopped', () => {
    expect(gateAsk({ ...project, stage: 'post-launch', gateNumber: 5 }, 5, TODAY)).toBeNull();
    expect(gateAsk({ ...project, status: 'killed' }, 4, TODAY)).toBeNull();
  });

  it('measures the time from today once the date planned for this gate has passed', () => {
    const late = { ...project, nextGateDate: '2026-10-01', projectedGateDates: { '5': '2027-01-23' } };
    expect(gateAsk(late, 4, TODAY)?.days).toBe(30);
    expect(gateAsk({ ...late, projectedGateDates: { '5': '2026-12-01' } }, 4, TODAY)?.until).toBeNull();
  });
});

it('puts a span in months, or in weeks when it is short', () => {
  expect([7, 30, 59, 60, 181, 365].map(formatSpan)).toEqual(['1 week', '4 weeks', '8 weeks', '2 months', '6 months', '12 months']);
});

describe('recordedNumbers', () => {
  const flagship = MATERIALS_PROJECTS.find((p) => p.id === 'proj-hffr-pa6')!;
  const record: GateReviewRecord = {
    id: 'r1', projectId: flagship.id, gateNumber: 5, reviewDate: '2026-12-24', attendees: [], deliverables: [],
    decision: 'hold', rationale: 'Wait for the audit.', mustMeet: [], shouldMeet: [],
    after: { stage: 'testing', gateNumber: 4, status: 'on-hold' },
    snapshot: gateSnapshot(flagship, '2026-12-24T10:00:00.000Z'),
    createdAt: '2026-12-24T10:00:00.000Z', updatedAt: '2026-12-24T10:00:00.000Z',
  };

  it('reads the snapshot, not what the project is worth now', () => {
    const now = { ...flagship, financials: { ...flagship.financials, cashFlows: [] } };
    // S × Pc × Pv − C × Pv − V = 16,954,531 × 0.56 − 720,000 − 440,000 left = 8,334,537; PI = that ÷ 1,340,000.
    expect(recordedNumbers(record, now)).toEqual([
      { term: 'ECV (Gate 4)', value: '$8.3M' },
      { term: 'PI (Gate 4)', value: '6.22' },
      { term: 'Resources remaining from Gate 4', value: '$1.3M' },
      { term: 'Ps (PRISM estimate)', value: '69%' },
      { term: 'PRISM score', value: '74.4 of 100' },
    ]);
  });

  it('has none for a review recorded before snapshots', () => {
    const { snapshot: _snapshot, ...old } = record;
    expect(recordedNumbers(old, flagship)).toEqual([]);
  });
});
