import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { deriveFinancials, type PrismProject } from '@/modules/projects/model';
import { gateSnapshot } from '../decision-outcome';
import type { GateReviewDecision, GateReviewRecord, GateSnapshot } from '../gate-review';
import { monitorProject } from '../gate-monitor';
import { SPARK_ITEM_IDS, type ScorecardRecord } from '@/modules/strategy/model';

const TODAY = '2026-12-10';

function review(
  id: string,
  decision: GateReviewDecision,
  extra: Partial<GateReviewRecord> = {},
): GateReviewRecord {
  const createdAt = extra.createdAt ?? '2026-02-24T10:00:00.000Z';
  return {
    id, projectId: 'proj-1', gateNumber: 3, reviewDate: createdAt.slice(0, 10), attendees: [], deliverables: [],
    decision, rationale: 'Recorded at the gate.', mustMeet: [], shouldMeet: [], createdAt, updatedAt: createdAt,
    ...(decision === 'conditional-go' && !extra.conditions
      ? { conditions: [{ id: 'c1', text: 'Plant trial', owner: 'Priya', dueDate: '2027-06-30' }] }
      : {}),
    ...extra,
  };
}

/** Scored 7 of 7 with this score and Ps (in percent), or 6 of 7. */
function scored(totalScore: number | null, ps: number | null): Pick<PrismProject, 'prismEvaluations'> {
  return {
    prismEvaluations: [{
      id: 'eval-1', projectId: 'proj-1', name: 'Gate 3 Review', mode: 'individual', raters: [], raterScores: [],
      calculations: { mainScores: {}, scoredCriteria: totalScore === null ? 6 : 7, totalScore, ps, psModel: 'lookup' },
      createdAt: '2026-02-24T10:00:00.000Z', updatedAt: '2026-02-24T10:00:00.000Z',
    }],
  };
}

/** The fixture project's own numbers as the plan, with these overrides (the project now: ECV 1,112,500 over 1,800,000 still to spend, PI 0.618). */
function plan(overrides: Partial<GateSnapshot>, project: PrismProject = makeProject()): GateReviewRecord {
  return review('plan', 'go', { snapshot: { ...gateSnapshot(project, '2026-02-24T10:00:00.000Z'), ...overrides } });
}

function signals(project: PrismProject, reviews: GateReviewRecord[] = []) {
  return monitorProject(project, reviews, TODAY)?.signals;
}

describe('monitorProject', () => {
  it('watches only projects a gate review can still decide', () => {
    expect(monitorProject(makeProject({ status: 'killed' }), [], TODAY)).toBeNull();
    expect(monitorProject(makeProject({ status: 'completed' }), [], TODAY)).toBeNull();
    expect(monitorProject(makeProject({ stage: 'launch', gateNumber: 5 }), [], TODAY)).toBeNull();
    expect(monitorProject(makeProject({ status: 'red-flag' }), [], TODAY)).not.toBeNull();
    expect(monitorProject(makeProject({ status: 'on-hold' }), [], TODAY)).not.toBeNull();
  });

  it('takes the plan from the latest Go or Conditional Go at the current gate', () => {
    const older = review('older', 'go', { snapshot: { ...plan({}).snapshot!, ecv: 1 } });
    const latest = review('latest', 'conditional-go', {
      createdAt: '2026-03-01T10:00:00.000Z',
      snapshot: plan({ ecv: 2 }).snapshot!,
    });
    const otherGate = review('g2', 'go', {
      gateNumber: 2,
      createdAt: '2026-04-01T10:00:00.000Z',
      snapshot: { ...plan({ ecv: 3 }).snapshot!, gateNumber: 2 },
    });
    const hold = review('hold', 'hold', { createdAt: '2026-05-01T10:00:00.000Z', snapshot: plan({ ecv: 4 }).snapshot! });
    const reading = monitorProject(makeProject(), [older, latest, otherGate, hold], TODAY);
    expect(reading?.plan?.review.id).toBe('latest');
    expect(reading?.now.ecv).toBe(1112500);
  });

  it('has no plan, and so no value signal, without a snapshot', () => {
    const reading = monitorProject(makeProject(), [review('go', 'go')], TODAY);
    expect(reading?.plan).toBeNull();
    expect(reading?.signals).toEqual([]);
  });

  it('flags ECV down more than 20% from plan, not at 20%', () => {
    expect(signals(makeProject(), [plan({ ecv: 1390625 })])).toEqual([]);
    const [signal] = signals(makeProject(), [plan({ ecv: 1400000 })])!;
    expect(signal?.kind).toBe('ecv-drop');
    expect(signal && 'change' in signal ? signal.change : null).toBeCloseTo(-0.2054, 3);
  });

  /** The fixture with these financials, derived as the store keeps them. */
  function withFinancials(financials: Partial<PrismProject['financials']>): PrismProject {
    const base = makeProject();
    const project = { ...base, financials: { ...base.financials, ...financials } };
    return { ...project, financials: deriveFinancials(project) };
  }

  it('flags a negative ECV once, with or without a plan', () => {
    const project = withFinancials({ probabilityCommercialSuccess: 0.1 });
    expect(project.financials.ecv).toBeCloseTo(-887_500, 0);
    expect(signals(project, [plan({ ecv: 1000, pi: null })])).toEqual([{ kind: 'ecv-negative' }]);
    expect(signals(project)).toEqual([{ kind: 'ecv-negative' }]);
  });

  it('does not call an ECV of exactly $0 negative', () => {
    const project = makeProject();
    project.financials = { ...project.financials, ecv: 0 };
    expect(signals(project)).toEqual([]);
  });

  it('flags PI down more than 20% from plan, not at 20%', () => {
    expect(signals(makeProject(), [plan({ pi: 0.772 })])).toEqual([]);
    expect(signals(makeProject(), [plan({ pi: 0.78 })])?.map((s) => s.kind)).toEqual(['pi-drop']);
  });

  it('compares with the plan on the same footing: money spent since does not make up for a worse outlook', () => {
    // Pd has slipped from 62.5% to 40% while $500K of Development was spent. From today the project looks
    // better than ever; on the plan's footing it is 8M x 0.192 - 500K x 0.32 - 700K x 0.4 - 600K = $496K.
    const project = withFinancials({ probabilityDevelopmentSuccess: 0.4, actualCostByStage: { development: 500_000 } });
    const reading = monitorProject(project, [plan({ pi: null })], TODAY)!;
    expect(reading.fromToday.ecv).toBeCloseTo(996_000, 0);
    expect(reading.now.ecv).toBeCloseTo(496_000, 0);
    expect(reading.signals.map((s) => s.kind)).toEqual(['ecv-drop']);
  });

  it('counts an overrun as spent, not as the estimate it broke', () => {
    const project = withFinancials({ actualCostByStage: { development: 900_000 } });
    const reading = monitorProject(project, [], TODAY)!;
    expect(project.financials.ecv).toBeCloseTo(1_112_500 + 600_000, 0);
    expect(reading.now.ecv).toBeCloseTo(1_112_500 - 300_000, 0);
  });

  it('flags Ps down more than 0.10 when 7 of 7 are scored then and now', () => {
    // Ps now 0.7: in floating point 0.8 - 0.7 is 0.10000000000000009, still exactly 0.10 down.
    const project = makeProject(scored(70, 70));
    expect(signals(project, [plan({ ps: 0.8 }, project)])).toEqual([]);
    expect(signals(project, [plan({ ps: 0.8101 }, project)])?.map((s) => s.kind)).toEqual(['ps-drop']);
    expect(signals(project, [plan({ ps: null }, project)])).toEqual([]);
    const sixOfSeven = makeProject(scored(null, null));
    expect(signals(sixOfSeven, [plan({ ps: 0.9 }, sixOfSeven)])).toEqual([]);
  });

  it('flags a PRISM score below 65, not at 65', () => {
    expect(signals(makeProject(scored(65, 50)))).toEqual([]);
    expect(signals(makeProject(scored(64.9, 50)))).toEqual([{ kind: 'score-below', score: 64.9 }]);
    expect(signals(makeProject(scored(null, null)))).toEqual([]);
  });

  it('reads an AI-adoption project’s latest SPARK total, below 65, and no PRISM score', () => {
    // RAPID Stage 2 (development): Gate 3 decides it. A leftover PRISM evaluation from another track is ignored.
    const tool = makeProject({ ...scored(40, 30), trackType: 'ai-adoption', processVariant: 'rapid', gateNumber: 2 });
    const spark = (gateNumber: number, score: number): ScorecardRecord => ({
      id: `sc-${gateNumber}`, projectId: tool.id, kind: 'spark-2025', gateNumber,
      raters: [{ id: 'g', name: 'Priya Nair', role: 'gatekeeper', scores: Object.fromEntries(SPARK_ITEM_IDS.map((id) => [id, score])), scoredAt: '2026-11-01T00:00:00.000Z' }],
      createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z',
    });
    const read = (scorecards: ScorecardRecord[]) => monitorProject(tool, [], TODAY, scorecards)?.signals;

    expect(read([])).toEqual([]);
    // Gate 2's scoring stands until Gate 3's is made; all sixes is 60.
    expect(read([spark(2, 6)])).toEqual([{ kind: 'spark-below', score: 60 }]);
    expect(read([spark(2, 6), spark(3, 7)])).toEqual([]);
    // A Gate 3 record no gatekeeper has finished leaves Gate 2's score standing.
    expect(read([spark(2, 6), { ...spark(3, 7), raters: [] }])).toEqual([{ kind: 'spark-below', score: 60 }]);
    // A scoring for a gate past the one under review does not count.
    expect(read([spark(4, 6)])).toEqual([]);
    expect(monitorProject(tool, [], TODAY)?.now).toMatchObject({ ps: null, prismScore: null });
  });

  it('flags a next gate date before today, not on it', () => {
    expect(signals(makeProject({ nextGateDate: TODAY }))).toEqual([]);
    expect(signals(makeProject({ nextGateDate: '2026-12-09' }))).toEqual([
      { kind: 'next-gate-date-passed', date: '2026-12-09' },
    ]);
  });

  it("flags the review gate's projected date before today, and no other gate's", () => {
    expect(signals(makeProject({ projectedGateDates: { '4': TODAY } }))).toEqual([]);
    expect(signals(makeProject({ projectedGateDates: { '3': '2026-01-31', '4': '2026-11-30' } }))).toEqual([
      { kind: 'gate-date-passed', gate: 4, date: '2026-11-30' },
    ]);
  });

  it('counts overdue conditions', () => {
    const conditions = [
      { id: 'c1', text: 'Plant trial', owner: 'Priya', dueDate: '2026-09-30' },
      { id: 'c2', text: 'Feedstock contract', owner: 'Ingrid', dueDate: '2026-12-09' },
      { id: 'c3', text: 'Food-contact letter', owner: 'Ingrid', dueDate: TODAY },
    ];
    expect(signals(makeProject(), [review('cg', 'conditional-go', { conditions })])).toEqual([
      { kind: 'conditions-overdue', count: 2 },
    ]);
    expect(signals(makeProject(), [review('cg', 'conditional-go', { conditions: conditions.slice(0, 1) })])).toEqual([
      { kind: 'conditions-overdue', count: 1 },
    ]);
  });

  it('flags a Hold older than 3 months, counted from the Hold decision', () => {
    const held = makeProject({ status: 'on-hold' });
    const holdOn = (date: string) => [review('hold', 'hold', { reviewDate: date })];
    expect(signals(held, holdOn('2026-09-10'))).toEqual([]);
    expect(signals(held, holdOn('2026-09-09'))).toEqual([{ kind: 'hold-age', since: '2026-09-09' }]);
    // Three months from Aug 31 is Nov 30, the end of the shorter month.
    expect(signals(held, holdOn('2026-08-31'))).toEqual([{ kind: 'hold-age', since: '2026-08-31' }]);
    expect(monitorProject(held, holdOn('2026-08-31'), '2026-12-01')?.signals).toEqual([{ kind: 'hold-age', since: '2026-08-31' }]);
    expect(monitorProject(held, holdOn('2026-08-31'), '2026-11-30')?.signals).toEqual([]);
    // On hold with no Hold decision on record: no date to count from.
    expect(signals(held)).toEqual([]);
  });

  it('flags the stage under way once it has spent more than its estimate, since the rest of it then counts as free', () => {
    const spent = (amount: number, stage: PrismProject['stage'] = 'development') =>
      signals(withFinancials({ actualCostByStage: { [stage]: amount } }));
    // The fixture is in Development, estimated at $600K.
    expect(spent(600_000)).toEqual([]);
    expect(spent(600_001)).toEqual([{ kind: 'stage-over-estimate', stage: 'Development' }]);
    // A finished stage has nothing left to count: its overrun is the budget line's.
    expect(spent(5_000_000, 'business-case')).toEqual([]);
  });

  it('flags a red flag first, as someone has already asked for the review', () => {
    expect(signals(makeProject({ status: 'red-flag', trl: 6, mrl: 4 }))?.map((s) => s.kind)).toEqual(['red-flag', 'mrl-lag']);
  });

  it('says whether money spent since the plan is counted in a drop', () => {
    const slipped = { probabilityDevelopmentSuccess: 0.4 };
    const drops = (project: PrismProject) => signals(project, [plan({ pi: null })]);
    expect(drops(withFinancials(slipped))).toMatchObject([{ kind: 'ecv-drop', spentCounted: false }]);
    expect(drops(withFinancials({ ...slipped, actualCostByStage: { development: 500_000 } }))).toMatchObject([{ kind: 'ecv-drop', spentCounted: true }]);
  });

  it('flags MRL lagging TRL by 2 or more', () => {
    expect(signals(makeProject({ trl: 6, mrl: 4 }))).toEqual([{ kind: 'mrl-lag', lag: 2 }]);
    expect(signals(makeProject({ trl: 6, mrl: 5 }))).toEqual([]);
  });

  it('lists value signals first', () => {
    const project = makeProject({ trl: 6, mrl: 4, nextGateDate: '2026-12-01', ...scored(60, 50) });
    expect(signals(project, [plan({ ecv: 2000000, ps: 0.5 }, project)])?.map((s) => s.kind)).toEqual([
      'ecv-drop',
      'score-below',
      'next-gate-date-passed',
      'mrl-lag',
    ]);
  });
});

describe('the agenda of a gate meeting', () => {
  const agenda = (project: PrismProject, reviews: GateReviewRecord[] = []) => monitorProject(project, reviews, TODAY)?.agenda;
  const inTesting = (planned: number, actual: number) => {
    const base = makeProject({ stage: 'testing', gateNumber: 4 });
    return { ...base, financials: { ...base.financials, plannedCostByStage: { development: planned }, actualCostByStage: { development: actual } } };
  };
  const trials = (...results: ['pass' | 'fail' | 'pending', string][]): Pick<PrismProject, 'customerQualifications'> => ({
    customerQualifications: [{ id: 'q', customer: 'Converter', stage: 'lab-trial', trials: results.map(([result, date], i) => ({ id: `t${i}`, date, grade: 'A', result })) }],
  });

  it('is the signals, then the budget, then the failed trials', () => {
    const project = { ...inTesting(100_000, 130_000), ...trials(['fail', '2026-06-01'], ['fail', '2026-08-01'], ['pending', '2026-11-01']), trl: 6, mrl: 4 };
    expect(agenda(project)).toEqual([
      { kind: 'mrl-lag', lag: 2 },
      { kind: 'budget', stages: 'Development', percent: 30 },
      { kind: 'trials-failed', count: 2 },
    ]);
    // Neither is a reason of the monitor's own: the dashboard lists signals only.
    expect(signals(project)).toEqual([{ kind: 'mrl-lag', lag: 2 }]);
  });

  describe('assumptions', () => {
    const assumption = (id: string, gate: number, result?: { held: boolean; at: string }) => ({ id, text: id, gate, createdAt: '2026-01-01T00:00:00.000Z', ...(result && { result }) });
    const wrong = assumption('wrong', 4, { held: false, at: '2026-06-01T00:00:00.000Z' });

    it('proved wrong since the latest decision call for a review, until a decision has seen them', () => {
      const project = makeProject({ assumptions: [wrong, assumption('held', 4, { held: true, at: '2026-06-01T00:00:00.000Z' })] });
      expect(signals(project)).toEqual([{ kind: 'assumptions-wrong', count: 1 }]);
      expect(signals(project, [review('before', 'go')])).toEqual([{ kind: 'assumptions-wrong', count: 1 }]);
      expect(signals(project, [review('before', 'go'), review('after', 'hold', { createdAt: '2026-06-02' })])).toEqual([]);
    });

    it('due by the coming gate and untested are a fact for its meeting, not a call for one', () => {
      // In Development, so the next review is Gate 4.
      const project = makeProject({ assumptions: [assumption('late', 3), assumption('due', 4), assumption('later', 5)] });
      expect(agenda(project)).toEqual([{ kind: 'assumptions-untested', count: 2 }]);
      expect(signals(project)).toEqual([]);
    });
  });

  it('names the costs the ECV lacks, where there is an ECV', () => {
    const blank = makeProject({ financials: { ...makeProject().financials, validationCost: 0 } });
    expect(agenda(blank)).toEqual([{ kind: 'costs-not-entered', missing: 'Testing cost not entered' }]);
    expect(signals(blank)).toEqual([]);
    expect(agenda({ ...blank, financials: { ...blank.financials, cashFlows: [] } })).toEqual([]);
    expect(agenda({ ...blank, financials: { ...blank.financials, zeroCosts: ['validationCost'] } })).toEqual([]);
  });

  it('carries a budget under plan too, and none within 5% of it', () => {
    expect(agenda(inTesting(100_000, 80_000))).toEqual([{ kind: 'budget', stages: 'Development', percent: -20 }]);
    expect(agenda(inTesting(100_000, 104_000))).toEqual([]);
  });

  it('drops a failed trial once the same customer passes a later one', () => {
    expect(agenda(makeProject(trials(['fail', '2026-06-01'], ['pass', '2026-08-01'])))).toEqual([]);
    expect(agenda(makeProject(trials(['pass', '2026-06-01'], ['fail', '2026-08-01'])))).toEqual([{ kind: 'trials-failed', count: 1 }]);
    const [passed] = trials(['pass', '2026-08-01']).customerQualifications!;
    const [failed] = trials(['fail', '2026-06-01']).customerQualifications!;
    expect(agenda(makeProject({ customerQualifications: [{ ...passed!, id: 'other' }, failed!] }))).toEqual([{ kind: 'trials-failed', count: 1 }]);
  });
});
