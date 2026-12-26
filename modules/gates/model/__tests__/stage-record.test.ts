import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { EVEN_PROBABILITIES, type NewProjectProbabilities, type PrismProject } from '@/modules/projects/model';
import { decisionOutcome, gateSnapshot } from '../decision-outcome';
import type { GateReviewDecision, GateReviewRecord } from '../gate-review';
import type { PostLaunchReview } from '../post-launch-review';
import { allowedRange, compareStage, stageRecordText, stageRecords, type StageRecord } from '../stage-record';

/** Pf .9, Pd .8, Pv .7, Pc .6: each stage's estimate can be told from the others. */
const ENTERED: NewProjectProbabilities = {
  probabilityFeasibilitySuccess: 0.9,
  probabilityDevelopmentSuccess: 0.8,
  probabilityValidationSuccess: 0.7,
  probabilityCommercialSuccess: 0.6,
};

const chancesOf = (chances: NewProjectProbabilities, setAt?: string) => ({
  ...makeProject().financials,
  ...chances,
  ...(setAt === undefined ? {} : { probabilitiesSetAt: setAt }),
});

let made = 0;
/** A decision recorded at noon on `day`, with the chances the project held. `day` is also the day it names, unless `held` says another. */
function review(decision: GateReviewDecision, gateNumber: number, day: string, extra: Partial<GateReviewRecord> & { chances?: NewProjectProbabilities; setAt?: string } = {}): GateReviewRecord {
  const { chances = ENTERED, setAt, ...rest } = extra;
  const createdAt = `${day}T12:00:00.000Z`;
  made += 1;
  return {
    id: `r${made}`, projectId: 'proj-1', gateNumber, reviewDate: day, attendees: [], deliverables: [], decision, rationale: 'Decided.',
    mustMeet: [], shouldMeet: [], snapshot: gateSnapshot(makeProject({ financials: chancesOf(chances, setAt) }), createdAt), createdAt, updatedAt: createdAt, ...rest,
  };
}

function launchReview(reviewType: PostLaunchReview['reviewType'], met: boolean, day: string): PostLaunchReview {
  return { id: `plr-${day}`, projectId: 'proj-1', reviewType, metFinancialObjectives: met, reviewedBy: 'Reviewer', reviewedAt: day, createdAt: `${day}T12:00:00.000Z`, updatedAt: `${day}T12:00:00.000Z` };
}

/** The records of one project, by stage, without the stages it never went into. */
function recordOf(project: PrismProject, reviews: GateReviewRecord[], launches: PostLaunchReview[] = []): Record<string, StageRecord> {
  return Object.fromEntries(stageRecords([project], reviews, launches).filter((r) => r.gotThrough + r.stopped + r.stoppedForOtherReasons + r.stillIn > 0).map((r) => [r.stage, r]));
}

const texts = (records: Record<string, StageRecord>) => Object.fromEntries(Object.entries(records).map(([stage, record]) => [stage, stageRecordText(record)]));

const GO_2 = review('go', 2, '2025-01-10');
const GO_3 = review('go', 3, '2025-06-10');
const GO_4 = review('go', 4, '2026-01-10');
const GO_5 = review('go', 5, '2026-06-10');

describe('stageRecords: who went in and what became of them', () => {
  it('counts a Kill in the stage it stopped in and in none after it', () => {
    const killed = makeProject({ stage: 'development', gateNumber: 3, status: 'killed', killedAt: '2025-12-01T12:00:00.000Z', killReason: 'technical' });
    expect(texts(recordOf(killed, [GO_2, GO_3]))).toEqual({ 'Business Case': '1 went in: 1 got through', Development: '1 went in: 1 stopped' });
  });

  it('reads the stage, not the gate: Lite holds Gate 3 in Testing too, and gets there from Development without a gate', () => {
    const lite = { processVariant: 'lite', stage: 'testing', gateNumber: 3, stageChangedAt: '2025-09-01T12:00:00.000Z' } as const;
    expect(texts(recordOf(makeProject(lite), [GO_3]))).toEqual({ Development: '1 went in: 1 got through', Testing: '1 went in: 1 still in it' });
    expect(texts(recordOf(makeProject({ ...lite, status: 'killed', killedAt: '2025-12-01T12:00:00.000Z' }), [GO_3]))).toEqual({
      Development: '1 went in: 1 got through',
      Testing: '1 went in: 1 stopped',
    });
  });

  it('leaves out a project loaded into Testing with no Go, until a Go opens a stage for it', () => {
    const loaded = makeProject({ stage: 'testing', gateNumber: 4 });
    expect(recordOf(loaded, [])).toEqual({});
    expect(recordOf(loaded, [review('hold', 5, '2026-02-01')])).toEqual({});
    expect(texts(recordOf(makeProject({ stage: 'launch', gateNumber: 5 }), [GO_5]))).toEqual({ Market: '1 went in: 1 has no Final review yet' });
  });

  it('counts a project a Recycle sent back once, with the estimate of the later Go', () => {
    const again = review('go', 3, '2026-03-10', { chances: { ...ENTERED, probabilityDevelopmentSuccess: 0.4 } });
    const back = review('recycle', 4, '2025-11-10');
    const { Development } = recordOf(makeProject({ stage: 'development' }), [GO_2, GO_3, back, again]);
    expect(stageRecordText(Development!)).toBe('1 went in: 1 still in it');
    expect(Development!.compared.chances).toEqual([0.4]);

    // Sent back from Testing, it has not reached Testing now.
    expect(texts(recordOf(makeProject({ stage: 'development' }), [GO_3, GO_4, review('recycle', 5, '2026-05-10')]))).toEqual({ Development: '1 went in: 1 still in it' });
  });

  it('works out the stage a Go opened when an old review does not say', () => {
    const inDevelopment = makeProject({ stage: 'development' });
    const after = decisionOutcome(makeProject({ stage: 'business-case', gateNumber: 2 }), 'go');
    expect(after.stage).toBe('development');
    expect(GO_3).not.toHaveProperty('after');
    expect(recordOf(inDevelopment, [GO_3])).toEqual(recordOf(inDevelopment, [{ ...GO_3, after }]));
    expect(recordOf(inDevelopment, [GO_3])['Development']?.stillIn).toBe(1);
  });

  it('ends technology development with Development, on the estimate of the Go that opened it', () => {
    const td = { trackType: 'technology-development', processVariant: 'td', stage: 'development' } as const;
    // Gate 4 hands the project on: it completes where it stands, so that Go opened no stage.
    const handOver = review('go', 4, '2026-01-10', { after: decisionOutcome(makeProject(td), 'go'), chances: { ...ENTERED, probabilityDevelopmentSuccess: 1 } });
    expect(handOver.after).toMatchObject({ stage: 'development', status: 'completed' });
    const records = recordOf(makeProject({ ...td, gateNumber: 4, status: 'completed', completedAt: handOver.createdAt }), [GO_3, handOver]);
    expect(texts(records)).toEqual({ Development: '1 went in: 1 got through' });
    expect(records['Development']!.compared.chances).toEqual([0.8]);

    // The same track on the full process, which goes on to Testing.
    expect(texts(recordOf(makeProject({ trackType: 'technology-development', stage: 'testing' }), [GO_3, GO_4]))).toEqual({ Development: '1 went in: 1 got through' });
  });

  it('never counts an AI-adoption project', () => {
    expect(recordOf(makeProject({ trackType: 'ai-adoption', processVariant: 'rapid', stage: 'testing' }), [GO_2, GO_3])).toEqual({});
  });

  it('takes the market answer from a Final review alone', () => {
    const launched = makeProject({ stage: 'post-launch', gateNumber: 5 });
    const market = (project: PrismProject, launches: PostLaunchReview[]) => texts(recordOf(project, [GO_5], launches))['Market'];
    expect(market(launched, [launchReview('initial', true, '2026-08-01')])).toBe('1 went in: 1 has no Final review yet');
    expect(market({ ...launched, status: 'completed' }, [])).toBe('1 went in: 1 has no Final review yet');
    expect(market({ ...launched, status: 'completed' }, [launchReview('initial', false, '2026-08-01'), launchReview('final', true, '2026-10-01')])).toBe('1 went in: 1 met its objectives');
    expect(market({ ...launched, status: 'completed' }, [launchReview('final', false, '2026-10-01')])).toBe('1 went in: 1 did not meet its objectives');
    expect(market({ ...launched, status: 'killed', killedAt: '2026-09-01T12:00:00.000Z' }, [])).toBe('1 went in: 1 did not meet its objectives');
  });
});

describe('stageRecords: which estimates are compared', () => {
  const inDevelopment = makeProject({ stage: 'development' });
  const killed = makeProject({ stage: 'development', status: 'killed', killedAt: '2025-12-01T12:00:00.000Z' });

  it('takes each stage from its own chance: Pf, Pd, Pv, Pc', () => {
    const records = stageRecords([makeProject({ stage: 'post-launch', gateNumber: 5 })], [GO_2, GO_3, GO_4, GO_5], []);
    expect(records.map(({ stage, symbol, compared }) => [stage, symbol, compared.chances])).toEqual([
      ['Business Case', 'Pf', [0.9]],
      ['Development', 'Pd', [0.8]],
      ['Testing', 'Pv', [0.7]],
      ['Market', 'Pc', [0.6]],
    ]);
  });

  it('counts but does not compare a project whose four chances nobody entered', () => {
    const untouched = recordOf(killed, [review('go', 3, '2025-06-10', { chances: EVEN_PROBABILITIES })])['Development']!;
    expect(untouched).toMatchObject({ stopped: 1, compared: { chances: [] }, withoutEstimate: ['proj-1'] });
    // Only Pc typed: the one date does not make the 50% of the others anybody's estimate.
    const onlyPc = { chances: { ...EVEN_PROBABILITIES, probabilityCommercialSuccess: 0.6 }, setAt: '2025-06-01T12:00:00.000Z' };
    expect(recordOf(killed, [review('go', 3, '2025-06-10', onlyPc)])['Development']).toMatchObject({ compared: { chances: [] }, withoutEstimate: ['proj-1'] });
    // What a promoted idea started with before 0.10.0, until somebody enters one.
    const fromIdea = { probabilityFeasibilitySuccess: 0.7, probabilityDevelopmentSuccess: 0.7, probabilityValidationSuccess: 0.8, probabilityCommercialSuccess: 0.6 };
    expect(recordOf(killed, [review('go', 3, '2025-06-10', { chances: fromIdea })])['Development']!.compared.chances).toEqual([]);
    expect(recordOf(killed, [review('go', 3, '2025-06-10', { chances: fromIdea, setAt: '2025-06-01T12:00:00.000Z' })])['Development']!.compared.chances).toEqual([0.7]);
    // A review recorded before snapshots were kept.
    const { snapshot: _snapshot, ...bare } = GO_3;
    expect(recordOf(inDevelopment, [bare])['Development']).toMatchObject({ stillIn: 1, compared: { chances: [], stillIn: 0 }, withoutEstimate: ['proj-1'] });
  });

  it('counts but does not compare an estimate recorded on the day of the answer or after it', () => {
    const compared = (project: PrismProject, reviews: GateReviewRecord[], launches: PostLaunchReview[] = []) =>
      Object.fromEntries(Object.entries(recordOf(project, reviews, launches)).map(([stage, record]) => [stage, record.compared.chances.length]));

    expect(compared(killed, [GO_3])).toEqual({ Development: 1 });
    // Go and Kill on one day.
    expect(compared({ ...killed, killedAt: '2025-06-10T15:00:00.000Z' }, [GO_3])).toEqual({ Development: 0 });
    // Typed in over two days, for a Kill the meeting took long before.
    const oldKill = review('kill', 4, '2025-06-11', { reviewDate: '2024-03-01' });
    expect(compared({ ...killed, killedAt: oldKill.createdAt }, [GO_3, oldKill])).toEqual({ Development: 0 });
    // Got through: the Go that took it out of the stage, the day it names or the day it was recorded.
    const testing = makeProject({ stage: 'testing' });
    expect(compared(testing, [GO_3, GO_4])).toEqual({ Development: 1, Testing: 1 });
    expect(compared(testing, [GO_3, review('go', 4, '2025-06-10')])).toEqual({ Development: 0, Testing: 1 });
    expect(compared(testing, [GO_3, review('go', 4, '2025-06-11', { reviewDate: '2024-03-01' })])).toEqual({ Development: 0, Testing: 1 });
    // Got through with no gate: the day of the move.
    const lite = makeProject({ processVariant: 'lite', stage: 'testing', stageChangedAt: '2025-06-10T16:00:00.000Z' });
    expect(compared(lite, [GO_3])).toEqual({ Development: 0, Testing: 1 });
    expect(compared({ ...lite, stageChangedAt: '2025-06-11T12:00:00.000Z' }, [GO_3])).toEqual({ Development: 1, Testing: 1 });
    // The market's answer.
    const launched = makeProject({ stage: 'post-launch', gateNumber: 5, status: 'completed' });
    expect(compared(launched, [GO_5], [launchReview('final', true, '2026-10-01')])).toEqual({ Market: 1 });
    expect(compared(launched, [GO_5], [{ ...launchReview('final', true, '2026-10-01'), reviewedAt: '2026-06-10' }])).toEqual({ Market: 0 });
  });

  it.each(['priorities', 'licensed-out', 'spun-out'] as const)('shows a Kill for %s apart and leaves it out of the comparison', (killReason) => {
    const record = recordOf({ ...killed, killReason }, [GO_3])['Development']!;
    expect(record).toMatchObject({ stopped: 0, stoppedForOtherReasons: 1, compared: { chances: [], gotThrough: 0, stillIn: 0 }, withoutEstimate: [] });
    expect(stageRecordText(record)).toBe('1 went in: 1 stopped for other reasons');
  });

  it.each(['technical', 'market', undefined] as const)('counts a Kill for reason %s as stopped', (killReason) => {
    const record = recordOf({ ...killed, ...(killReason ? { killReason } : {}) }, [GO_3])['Development']!;
    expect(record).toMatchObject({ stopped: 1, stoppedForOtherReasons: 0, compared: { chances: [0.8], gotThrough: 0, stillIn: 0 } });
  });
});

describe('allowedRange', () => {
  it.each([
    [[0.5, 0.5], [0, 2]],
    [Array(5).fill(0.8), [2, 5]],
    [Array(12).fill(0.7), [5, 11]],
    [[1, 1], [2, 2]],
    [[0, 0, 1], [1, 1]],
    [[], [0, 0]],
  ])('%j allows %j', (chances, range) => {
    expect(allowedRange(chances)).toEqual(range);
  });

  it('gives the binomial cut for unequal chances whatever their order', () => {
    const chances = [0.9, 0.35, 0.6, 0.8, 0.5, 0.75];
    // Every one of the 64 ways the six can end, added up by how many get through.
    const counts = Array(7).fill(0) as number[];
    for (let ends = 0; ends < 64; ends++) {
      const through = chances.map((_, i) => (ends >> i) & 1);
      counts[through.reduce((sum, t) => sum + t, 0)]! += through.reduce((p, t, i) => p * (t ? chances[i]! : 1 - chances[i]!), 1);
    }
    const upTo = (k: number) => counts.slice(0, k + 1).reduce((a, b) => a + b, 0);
    const from = (k: number) => counts.slice(k).reduce((a, b) => a + b, 0);
    const [low, high] = allowedRange(chances);
    expect(upTo(low)).toBeGreaterThan(0.025);
    expect(upTo(low - 1)).toBeLessThanOrEqual(0.025);
    expect(from(high)).toBeGreaterThan(0.025);
    expect(from(high + 1)).toBeLessThanOrEqual(0.025);
    expect(allowedRange(chances.toReversed())).toEqual([low, high]);
  });
});

describe('compareStage', () => {
  const record = (chances: number[], gotThrough: number, stillIn: number): StageRecord => ({
    stage: 'Development', symbol: 'Pd', gotThrough, stopped: chances.length - gotThrough - stillIn, stoppedForOtherReasons: 0, stillIn, compared: { chances, gotThrough, stillIn }, withoutEstimate: [],
  });

  it('counts the projects still in the stage both ways, and is outside only when the ranges do not touch', () => {
    const twelve = Array(12).fill(0.7) as number[];
    expect(compareStage(record(twelve, 4, 1))).toEqual({ of: 12, answered: 11, couldEnd: [4, 5], allowed: [5, 11], outside: null });
    expect(compareStage(record(twelve, 4, 0)).outside).toBe('fewer');
    expect(compareStage(record(twelve, 11, 1)).outside).toBeNull();
    expect(compareStage(record(twelve, 12, 0)).outside).toBe('more');
  });
});

describe('stageRecordText', () => {
  it('names each outcome some project had', () => {
    const record: StageRecord = { stage: 'Development', symbol: 'Pd', gotThrough: 4, stopped: 3, stoppedForOtherReasons: 1, stillIn: 6, compared: { chances: [], gotThrough: 0, stillIn: 0 }, withoutEstimate: [] };
    expect(stageRecordText(record)).toBe('14 went in: 4 got through, 3 stopped, 1 stopped for other reasons, 6 still in it');
    expect(stageRecordText({ ...record, stage: 'Market' })).toBe('14 went in: 4 met their objectives, 3 did not, 1 stopped for other reasons, 6 have no Final review yet');
    expect(stageRecordText({ ...record, stage: 'Market', gotThrough: 0 })).toBe('10 went in: 3 did not meet their objectives, 1 stopped for other reasons, 6 have no Final review yet');
  });
});
