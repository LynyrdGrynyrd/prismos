import { render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import { makeObjective } from '@/composition/testing/fixtures/objectives';
import { PRISM_CRITERIA } from '@/modules/prism/model';
import { gateSnapshot } from '@/modules/gates/model/decision-outcome';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import type { PrismEvaluationModel, ProjectRisk, RiskLevel } from '@/modules/projects/model';
import { reviewedGate } from '@/modules/projects/model';
import type { PrismProject } from '@/modules/projects/model';
import { applyPatch } from '@/shared/lib/patch';
import type { Patch } from '@/shared/lib/patch';
import { GateOnePager } from '../GateOnePager';

const { loadGateReviews } = useStore.getState();

const neutral = Object.fromEntries(PRISM_CRITERIA.map((c) => [c.id, 5]));

// EF has the highest raw score (9) but a small weight (+1.6); PA's 7 weighs more (+5.6).
const EVALUATION: PrismEvaluationModel = {
  id: 'eval-1',
  projectId: 'proj-1',
  name: 'Gate 3',
  mode: 'individual',
  raters: [],
  raterScores: [],
  calculations: { mainScores: { ...neutral, PA: 7, EF: 9, MA: 3 }, scoredCriteria: 7, totalScore: 61.4, ps: 58, psModel: 'lookup' },
  createdAt: '2026-11-01T00:00:00Z',
  updatedAt: '2026-11-01T00:00:00Z',
};

/** A forecast that earns nothing, so the ECV is the costs alone. */
const NO_EARNINGS = [{ year: 1, amount: 0 }];

function project(overrides: Patch<PrismProject> = {}): PrismProject {
  const base = makeProject({ gate: 3, name: 'Clear Barrier Film' });
  return applyPatch({
    ...base,
    id: 'proj-1',
    mrl: 4,
    scaleUpStage: 'pilot',
    endMarkets: ['packaging'],
    okrIds: ['okr-a'],
    prismEvaluations: [EVALUATION],
    financials: { ...base.financials, ecv: 1_200_000, productivityIndex: 2.4, resourcesRemaining: 500_000 },
    customerQualifications: [
      {
        id: 'q-1',
        customer: 'Acme Molding',
        stage: 'lab-trial',
        trials: [
          { id: 't-old', date: '2026-09-01', grade: 'CB-1', result: 'fail' },
          { id: 't-new', date: '2026-11-02', grade: 'CB-2', result: 'pass' },
          { id: 't-mid', date: '2026-10-01', grade: 'CB-1b', result: 'pending' },
        ],
      },
    ],
  }, overrides);
}

function review(overrides: Partial<GateReviewRecord> = {}): GateReviewRecord {
  return {
    id: 'r1', projectId: 'proj-1', gateNumber: 3, reviewDate: '2026-11-20', attendees: [], deliverables: [],
    decision: 'hold', rationale: 'Wait for the plant trial.', mustMeet: [], shouldMeet: [],
    createdAt: '2026-11-20T10:00:00.000Z', updatedAt: '2026-11-20T10:00:00.000Z',
    ...overrides,
  };
}

function setStore(p: PrismProject, gateReviews: GateReviewRecord[] = []) {
  useStore.setState({
    gateReviews,
    isGateReviewsHydrated: true,
    prismProjects: [p],
    portfolioSettings: {
      ...useStore.getState().portfolioSettings,
      gateTemplates: { '3': { mustMeet: ['Customer need confirmed'], shouldMeet: ['Margin target met'] } },
    },
    objectives: [makeObjective('okr-a', 'Grow circular sales', 0), makeObjective('okr-b', 'Qualify faster', 1)],
    scorecards: [],
  });
}

const value = (term: string) => screen.getByText(term, { selector: 'dt' }).nextElementSibling?.textContent;

describe('GateOnePager', () => {
  beforeEach(() => setStore(project()));

  it('heads the page with the project and its gate', () => {
    render(<GateOnePager projectId="proj-1" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Clear Barrier Film' })).toBeInTheDocument();
    expect(screen.getByText(/^Gate 3 Review · Business Case · /)).toBeInTheDocument();
  });

  it('shows the gate’s ECV, PI, Ps with its disclaimer, PRISM score and readiness', () => {
    setStore(project({ financials: { ...project().financials, cashFlows: NO_EARNINGS } }));
    render(<GateOnePager projectId="proj-1" />);
    // Re-derived from the inputs, never the stored $1.2M: S=0, C=200, V=50, D=100, Pd 0.8, Pv 0.7.
    // Gate 3: S×Ps − C×Pt − V×Pd − D = 0 − 200×0.56 − 50×0.8 − 100 = −252; PI = −252 / 350 still to spend.
    expect(value('ECV (Gate 3)')).toBe('-$252');
    expect(value('PI (Gate 3)')).toBe('-0.72');
    expect(value('Ps (PRISM estimate)')).toBe('58%');
    expect(value('PRISM score')).toBe('61.4 of 100');
    expect(value('Resources remaining from Gate 3')).toBe('$350');
    expect(value('Readiness')).toBe('TRL 4 · MRL 4 · Pilot');
    expect(value('End markets')).toBe('Packaging');
    expect(value('OKRs')).toBe('Grow circular sales');
    expect(screen.getByText(/^Ps approximation from examples Cooper published \(2025\)/)).toBeInTheDocument();
  });

  it('says why the project is on the agenda, in icon and words, and leaves the part out when there is nothing to say', async () => {
    setStore(project({ prismEvaluations: [] }));
    const { unmount } = render(<GateOnePager projectId="proj-1" />);
    expect(screen.queryByRole('region', { name: 'Signals' })).toBeNull();
    unmount();

    const base = project();
    setStore(project({
      trl: 6,
      status: 'red-flag',
      financials: { ...base.financials, plannedCostByStage: { scoping: 100 }, actualCostByStage: { scoping: 130, 'business-case': 500 } },
      customerQualifications: [{ id: 'q', customer: 'Converter', stage: 'lab-trial', trials: [{ id: 't', date: '2026-11-01', grade: 'A', result: 'fail' }] }],
    }));
    const { container } = render(<GateOnePager projectId="proj-1" />);
    const lines = within(screen.getByRole('region', { name: 'Signals' })).getAllByRole('listitem');
    expect(lines.map((line) => line.textContent)).toEqual([
      'Red flag',
      'Business Case is over its estimate',
      'PRISM score 61.4, below 65',
      'MRL lags TRL by 2',
      'Scoping 30.0% over plan',
      '1 failed trial, no pass since',
    ]);
    for (const line of lines) expect(line.querySelector('svg')).not.toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('lists the three most severe open risks, with their band, owner and mitigation', () => {
    const risk = (id: string, likelihood: RiskLevel, impact: RiskLevel, extra: Partial<ProjectRisk> = {}): ProjectRisk => ({
      id, title: `Risk ${id}`, category: 'technical', likelihood, impact, status: 'open', createdAt: '2026-12-01T00:00:00.000Z', ...extra,
    });
    setStore(project({
      risks: [
        risk('low', 'low', 'low'),
        risk('nine', 'high', 'high', { owner: 'Plant lead', mitigation: 'Second line' }),
        risk('closed', 'high', 'high', { status: 'closed' }),
        risk('four', 'medium', 'medium'),
        risk('six', 'medium', 'high'),
      ],
    }));
    render(<GateOnePager projectId="proj-1" />);

    const rows = within(screen.getByRole('region', { name: 'Top Risks' })).getAllByRole('row').slice(1);
    expect(rows.map((row) => row.textContent)).toEqual(['Risk nineHighPlant leadSecond line', 'Risk sixHigh——', 'Risk fourMedium——']);
  });

  it('says what the project is, whose it is, and what the gate is asked for', () => {
    setStore(project({ nextGateDate: '2099-01-10', projectedGateDates: { '4': '2099-07-10' } }));
    render(<GateOnePager projectId="proj-1" />);
    expect(screen.getByText('A project for canvas validation tests.')).toBeInTheDocument();
    expect(screen.getByText('Lead: Test Lead · Sponsor: Test Sponsor')).toBeInTheDocument();
    const ask = within(screen.getByRole('region', { name: 'The Ask' }));
    expect(ask.getByText('Money for Development').nextSibling).toHaveTextContent('$100');
    expect(ask.getByText('Time to Gate 4').nextSibling).toHaveTextContent('6 months, until Jul 10, 2099');
  });

  it("puts today's ECV beside the gate's, with the reason they differ", () => {
    setStore(project({ stage: 'development', gateNumber: 3, financials: { ...project().financials, cashFlows: [{ year: 0, amount: 1_000_000 }] } }));
    render(<GateOnePager projectId="proj-1" />);
    // Gate 4: 1M × 0.6 × 0.7 − 200 × 0.7 − 50 = $419,810; today, at Gate 3: that × 0.8 − 100 = $335,748.
    expect(value('ECV today')).toBe('$336K');
    expect(value('ECV (Gate 4)')).toBe('$420K');
    expect(screen.getByText('$336K today. $420K at Gate 4, once Development has succeeded and its remaining $100 is spent; that is an 80% chance.')).toBeInTheDocument();
  });

  it('leaves out every part with nothing in it, and keeps lines to fill in', () => {
    setStore(project({ stage: 'development', gateNumber: 3, prismEvaluations: [], customerQualifications: undefined, endMarkets: undefined, okrIds: undefined }));
    render(<GateOnePager projectId="proj-1" />);
    expect(screen.getAllByRole('region').map((region) => region.getAttribute('aria-labelledby'))).toEqual(['one-pager-ask', 'one-pager-decision']);
    for (const term of ['End markets', 'LCA status', 'OKRs', 'Biggest strength']) expect(screen.queryByText(term, { selector: 'dt' })).toBeNull();
    expect(value('Time to Gate 5')).toBe('');
    expect(value('Ps (PRISM estimate)')).toBe('Not scored');
    expect(screen.queryByText(/^Ps approximation/)).not.toBeInTheDocument();
  });

  it('names the biggest strength and weakness by impact, not by raw score', () => {
    render(<GateOnePager projectId="proj-1" />);
    expect(value('Biggest strength')).toBe('Product Advantage (+5.6)');
    expect(value('Biggest weakness')).toBe('Market Attractiveness (-3.6)');
  });

  it('never shows $0 for a Gate 1 project', () => {
    setStore(project({ stage: 'discovery', gateNumber: 1 }));
    render(<GateOnePager projectId="proj-1" />);
    expect(value('ECV (Gate 1)')).toBe('Too early at Gate 1');
    expect(value('PI (Gate 1)')).toBe('—');
    expect(screen.queryByText('$0')).not.toBeInTheDocument();
  });

  it('reviews an AI-adoption project on RAPID: no ECV or PI, RAPID criteria, no product rows', async () => {
    // RAPID Stage 2 (development), closed by Gate 3, Go to Pilots.
    setStore(project({ trackType: 'ai-adoption', processVariant: 'rapid', stage: 'development', gateNumber: 2 }));
    const { container } = render(<GateOnePager projectId="proj-1" />);

    expect(screen.getByText(/^Gate 3 Review · Acquisition and Testing \(Stage 2\) · /)).toBeInTheDocument();
    expect(value('ECV (Gate 3)')).toBe('Not computed for AI-adoption projects');
    expect(value('PI (Gate 3)')).toBe('—');
    const criteria = screen.getByRole('region', { name: 'Gate 3 Criteria' });
    expect(within(criteria).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Stage 2 tests: proof of concept, alpha and beta',
      'Updated business case',
    ]);
    expect(within(criteria).queryByText('Customer need confirmed')).toBeNull();
    for (const term of ['Readiness', 'End markets', 'LCA status']) {
      expect(screen.queryByText(term, { selector: 'dt' })).toBeNull();
    }
    expect(screen.queryByRole('region', { name: 'Eco-design' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Supply and Vulnerability' })).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('shows SPARK for the gate under review in place of PRISM, Ps and the VBS', () => {
    const tool = project({ trackType: 'ai-adoption', processVariant: 'rapid', stage: 'development', gateNumber: 2 });
    setStore(tool);
    const sparkAt = (gateNumber: number, scores: Record<string, number>) => ({
      id: `sc-${gateNumber}`, projectId: 'proj-1', kind: 'spark-2025' as const, gateNumber,
      raters: [{ id: 'g', name: 'Priya Nair', role: 'gatekeeper' as const, scores, scoredAt: '2026-11-01T00:00:00.000Z' }],
      createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z',
    });
    // 8, 7, 6, 5, 9, 6, 7 is 68.5; the Gate 2 scoring is another gate's.
    const ids = ['alignment', 'impact', 'feasibility', 'data', 'cost', 'implementation', 'ethics'];
    const values = [8, 7, 6, 5, 9, 6, 7];
    useStore.setState({ scorecards: [sparkAt(2, Object.fromEntries(ids.map((id) => [id, 2]))), sparkAt(3, Object.fromEntries(ids.map((id, i) => [id, values[i]!])))] });
    const { unmount } = render(<GateOnePager projectId="proj-1" />);

    expect(value('SPARK (Gate 3)')).toBe('68.5 of 100');
    for (const term of ['Ps (PRISM estimate)', 'PRISM score', 'VBS (Gate 3)']) {
      expect(screen.queryByText(term, { selector: 'dt' })).toBeNull();
    }
    expect(screen.queryByText('Biggest strength', { selector: 'dt' })).toBeNull();
    expect(screen.queryByText(/^Ps approximation/)).toBeNull();
    unmount();

    // Gate 3 under way: the complete Gate 2 scoring (all twos, 20) stands beside it, as the gate monitor reads it.
    useStore.setState({ scorecards: [sparkAt(2, Object.fromEntries(ids.map((id) => [id, 2]))), sparkAt(3, { alignment: 8, impact: 7 })] });
    render(<GateOnePager projectId="proj-1" />);
    expect(value('SPARK (Gate 3)')).toBe('2 of 7 scored');
    expect(value('SPARK (Gate 2)')).toBe('20.0 of 100');
  });

  it('lists each customer with its latest trial by date', () => {
    render(<GateOnePager projectId="proj-1" />);
    const row = screen.getByRole('row', { name: /Acme Molding/ });
    expect(within(row).getByText('Lab Trial')).toBeInTheDocument();
    expect(within(row).getByText('Nov 2, 2026 · CB-2 · Pass')).toBeInTheDocument();
  });

  it('prints the gate’s criteria and the five decisions with boxes to tick', () => {
    render(<GateOnePager projectId="proj-1" />);
    expect(screen.getByRole('heading', { name: 'Gate 3 Criteria' })).toBeInTheDocument();
    expect(screen.getByText('Customer need confirmed')).toBeInTheDocument();
    expect(screen.getByText('Margin target met')).toBeInTheDocument();
    const decision = screen.getByRole('heading', { name: 'Decision' }).parentElement!;
    expect(within(decision).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Go', 'Conditional Go', 'Kill', 'Hold', 'Recycle']);
  });

  it('shows the scored count, and no Ps or strengths, until all 7 criteria are scored', () => {
    const partial = { ...EVALUATION, calculations: { mainScores: { PA: 7, MA: 3, EF: 9, LMS: 5 }, scoredCriteria: 4, totalScore: null, ps: null, psModel: 'lookup' as const } };
    setStore(project({ prismEvaluations: [partial] }));
    render(<GateOnePager projectId="proj-1" />);
    expect(value('PRISM score')).toBe('4 of 7 criteria scored');
    expect(value('Ps (PRISM estimate)')).toBe('—');
    expect(screen.queryByText('Biggest strength')).not.toBeInTheDocument();
    expect(screen.queryByText(/^Ps approximation/)).not.toBeInTheDocument();
  });

  it('reviews the gate that closes the stage, with that gate’s ECV and PI', () => {
    setStore(project({ stage: 'testing', gateNumber: 4, financials: { ...project().financials, cashFlows: NO_EARNINGS } }));
    render(<GateOnePager projectId="proj-1" />);
    expect(screen.getByText(/^Gate 5 Review · Testing · /)).toBeInTheDocument();
    // Gate 5: S×Pc − C = 0 − 200 = −200; PI = −200 / 200.
    expect(value('ECV (Gate 5)')).toBe('-$200');
    expect(value('PI (Gate 5)')).toBe('-1.00');
    expect(screen.queryByText('ECV (Gate 4)')).not.toBeInTheDocument();
  });

  it('ticks a decision recorded at the review gate, with its date', async () => {
    setStore(project(), [review({ decision: 'hold', gateNumber: 3, reviewDate: '2026-11-20' })]);
    const { container } = render(<GateOnePager projectId="proj-1" />);
    const decision = screen.getByRole('heading', { name: 'Decision' }).parentElement!;
    const items = within(decision).getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual(['Go', 'Conditional Go', 'Kill', 'Hold · Recorded Nov 20, 2026', 'Recycle']);
    expect(items[3]!.querySelector('svg')).not.toBeNull();
    expect(items.filter((li) => li.querySelector('svg'))).toHaveLength(1);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('leaves every box blank when the latest decision was at another gate', () => {
    setStore(project(), [review({ decision: 'go', gateNumber: 2 })]);
    render(<GateOnePager projectId="proj-1" />);
    const decision = screen.getByRole('heading', { name: 'Decision' }).parentElement!;
    expect(within(decision).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Go', 'Conditional Go', 'Kill', 'Hold', 'Recycle']);
    expect(within(decision).queryByText(/Recorded/)).not.toBeInTheDocument();
  });

  it('lists the open conditions with owner, due date and status, and the next review date', () => {
    const conditions = [
      { id: 'c-late', text: 'Plant trial at the converter', owner: 'Priya', dueDate: '2020-01-31' },
      { id: 'c-done', text: 'Food-contact letter', owner: 'Sam', dueDate: '2020-01-31', metAt: '2020-01-15T00:00:00Z' },
    ];
    setStore(project({ nextGateDate: '2099-03-15' }), [review({ decision: 'conditional-go', gateNumber: 2, conditions })]);
    render(<GateOnePager projectId="proj-1" />);
    const conditionsCell = screen.getByText('Conditions', { selector: 'dt' }).nextElementSibling as HTMLElement;
    expect(within(conditionsCell).getByText('Plant trial at the converter')).toBeInTheDocument();
    expect(conditionsCell.textContent).toContain('Priya · Due Jan 31, 2020');
    expect(within(conditionsCell).getByText('Overdue')).toBeInTheDocument();
    expect(within(conditionsCell).queryByText('Food-contact letter')).not.toBeInTheDocument();
    expect(value('Next review')).toBe('Mar 15, 2099');
  });

  it('leaves Next review blank when the stored date has passed', () => {
    setStore(project({ nextGateDate: '2020-03-15' }));
    render(<GateOnePager projectId="proj-1" />);
    expect(value('Next review')).toBe('');
  });

  it('lists no conditions for a killed project', () => {
    const conditions = [{ id: 'c-late', text: 'Plant trial at the converter', owner: 'Priya', dueDate: '2020-01-31' }];
    setStore(project({ status: 'killed' }), [
      review({ id: 'r0', decision: 'conditional-go', gateNumber: 2, conditions, createdAt: '2026-01-01T00:00:00Z' }),
      review({ decision: 'kill', gateNumber: 3 }),
    ]);
    render(<GateOnePager projectId="proj-1" />);
    expect(value('Conditions')).toBe('');
    expect(screen.getByText('Kill · Recorded Nov 20, 2026')).toBeInTheDocument();
  });

  it('prints the reason of a Kill beside the decision', () => {
    const after = { stage: 'business-case', gateNumber: 2, status: 'killed', killReason: 'market' } as const;
    setStore(project({ status: 'killed', killReason: 'market' }), [review({ decision: 'kill', gateNumber: 3, after })]);
    render(<GateOnePager projectId="proj-1" />);
    expect(screen.getByText('Kill: market · Recorded Nov 20, 2026')).toBeInTheDocument();
  });

  it('holds the decision back until the gate reviews have loaded', () => {
    setStore(project(), [review({ decision: 'hold', gateNumber: 3 })]);
    useStore.setState({ isGateReviewsHydrated: false, loadGateReviews: async () => {} });
    render(<GateOnePager projectId="proj-1" />);
    const decision = screen.getByRole('heading', { name: 'Decision' }).parentElement!;
    expect(within(decision).queryAllByRole('listitem')).toHaveLength(0);
    expect(decision).toHaveAttribute('aria-busy', 'true');
  });

  it('uses the gate the app reviews next: none past XPress Gate 3 leaves the last gate passed', () => {
    setStore(project({ processVariant: 'xpress', stage: 'scoping', gateNumber: 1 }));
    render(<GateOnePager projectId="proj-1" />);
    // XPress closes no gate at Scoping; reviewGate is null, so the page stays at the gate passed.
    expect(screen.getByText(/^Gate 1 Review · /)).toBeInTheDocument();
  });

  it('keeps blank lines for paper when there are no conditions or next review date', () => {
    render(<GateOnePager projectId="proj-1" />);
    expect(value('Conditions')).toBe('');
    expect(value('Next review')).toBe('');
  });

  it('prints the latest supply and vulnerability answers, each with an icon and its text', async () => {
    const supplyCheck = [
      { item: 'material-availability' as const, answer: 'yes' as const },
      { item: 'sourcing-options' as const, answer: 'yes' as const },
      { item: 'regional-sourcing' as const, answer: 'no' as const, note: 'Single supplier in Asia' },
      { item: 'backup-technical-path' as const, answer: 'not-applicable' as const },
    ];
    setStore(project(), [
      review({ id: 'r-old', decision: 'go', gateNumber: 2, supplyCheck: [{ item: 'manufacturability', answer: 'no' }], createdAt: '2026-01-01T00:00:00Z', reviewDate: '2026-01-01' }),
      review({ decision: 'hold', gateNumber: 3, supplyCheck }),
    ]);
    const { container } = render(<GateOnePager projectId="proj-1" />);
    const section = screen.getByRole('heading', { name: 'Supply and Vulnerability' }).parentElement!;
    expect(within(section).getByText('Gate 3 review · Nov 20, 2026')).toBeInTheDocument();
    const answers = [...section.querySelectorAll('dt')];
    // The Nos lead, with their notes.
    expect(answers.map((dt) => [dt.textContent, dt.nextElementSibling?.textContent])).toEqual([
      ['No', 'Regional sourcing (Single supplier in Asia)'],
      ['Yes', 'Material availability · Sourcing options or backup supplier'],
      ['Not applicable', 'Backup technical path'],
    ]);
    for (const answer of answers) expect(answer.querySelector('svg')).not.toBeNull();
    expect(within(section).queryByText('Manufacturability')).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('leaves the section out until a review answered the questions', () => {
    render(<GateOnePager projectId="proj-1" />);
    expect(screen.queryByRole('heading', { name: 'Supply and Vulnerability' })).not.toBeInTheDocument();
  });

  it('prints the latest eco-design answers', async () => {
    setStore(project(), [
      review({ id: 'r-old', decision: 'go', gateNumber: 2, ecoCheck: [{ item: 'eco-risks', answer: 'no' }], createdAt: '2026-01-01T00:00:00Z', reviewDate: '2026-01-01' }),
      review({ decision: 'hold', gateNumber: 3, ecoCheck: [{ item: 'regulations', answer: 'yes' }, { item: 'eco-cost-benefit', answer: 'no', note: 'Recycled grade costs 12% more' }] }),
    ]);
    const { container } = render(<GateOnePager projectId="proj-1" />);
    const section = screen.getByRole('heading', { name: 'Eco-design' }).parentElement!;
    expect(within(section).getByText('Gate 3 review · Nov 20, 2026')).toBeInTheDocument();
    expect([...section.querySelectorAll('dt')].map((dt) => [dt.textContent, dt.nextElementSibling?.textContent])).toEqual([
      ['No', 'Cost-benefit of eco-design choices analyzed (Recycled grade costs 12% more)'],
      ['Yes', 'Current and anticipated environmental regulations met'],
    ]);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('shows the VBS for the gate under review beside the PRISM score: the total, the count while partial, or Not scored', () => {
    // In development after Gate 3, the review decides Gate 4: the page and its VBS are for Gate 4.
    const inDevelopment = project({ stage: 'development', gateNumber: 3 });
    setStore(inDevelopment);
    const gate = reviewedGate(inDevelopment);
    expect(gate).toBe(4);
    const rater = (role: 'gatekeeper' | 'team', scores: Record<string, number>) => ({
      id: role, name: 'Ana Ruiz', role, scores, scoredAt: '2026-12-12T00:00:00.000Z',
    });
    const scorecard = (raters: ReturnType<typeof rater>[], gateNumber = gate) => ({
      id: `sc-${gateNumber}`,
      projectId: inDevelopment.id,
      kind: 'vbs-2023' as const,
      gateNumber,
      raters,
      createdAt: '2026-12-12T00:00:00.000Z',
      updatedAt: '2026-12-12T00:00:00.000Z',
    });
    const all8 = { S1: 8, S2: 8, R1: 8, R2: 8, W1: 8, W2: 8, W3: 8, W4: 8, W5: 8, W6: 8 };
    const show = () => {
      const view = render(<GateOnePager projectId={inDevelopment.id} />);
      const shown = value('VBS (Gate 4)');
      view.unmount();
      return shown;
    };

    expect(show()).toBe('Not scored');
    // A team member's scores alone are not the gatekeepers' VBS.
    useStore.setState({ scorecards: [scorecard([rater('team', all8)])] });
    expect(show()).toBe('Not scored');
    useStore.setState({ scorecards: [scorecard([rater('gatekeeper', { S1: 8, R1: 6 })])] });
    expect(show()).toBe('2 of 10 scored');
    // All eights: 10 × ∛(8 × 8 × 7.992) = 79.97. The scorecard for Gate 3, the last gate passed, is not this one.
    useStore.setState({ scorecards: [scorecard([rater('gatekeeper', { S1: 1 })], 3), scorecard([rater('gatekeeper', all8)])] });
    expect(show()).toBe('80.0 of 100');
  });

  it('names the key results a project serves beside their objectives', () => {
    setStore(project({ okrIds: ['okr-a', 'okr-b'], keyResultIds: ['a-kr-2'] }));
    useStore.setState({
      objectives: [
        makeObjective('okr-a', 'Grow circular sales', 0, {
          keyResults: [
            { id: 'a-kr-1', title: 'Recycled-content sales', unit: '%', baseline: 8, target: 25, current: 14, dueDate: null },
            { id: 'a-kr-2', title: 'Certified grades', unit: 'grades', baseline: 0, target: 3, current: 1, dueDate: null },
          ],
        }),
        makeObjective('okr-b', 'Qualify faster', 1),
      ],
    });
    render(<GateOnePager projectId={project().id} />);
    expect(value('OKRs')).toBe('Grow circular sales (Certified grades) · Qualify faster');
  });

  it('prints the LCA status beside end markets and OKRs', () => {
    setStore(project({ lcaStatus: 'updated-with-test-data' }));
    render(<GateOnePager projectId="proj-1" />);
    expect(value('LCA status')).toBe('Updated with test data');
  });

  it('says a recorded review could not be loaded, not that it is gone or still coming', () => {
    useStore.setState({ prismProjects: [project()], gateReviews: [], isGateReviewsHydrated: false, isPostLaunchReviewsHydrated: true, loadFailures: ['gateReviews'], loadGateReviews: async () => {} });
    onTestFinished(() => useStore.setState({ loadFailures: [], loadGateReviews }));
    render(<GateOnePager projectId="proj-1" reviewId="gr-1" />);
    expect(screen.getByRole('status')).toHaveTextContent('This review could not be loaded.');
  });

  it('shows a way back when the project does not exist', () => {
    render(<GateOnePager projectId="missing" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Project not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Pipeline' })).toHaveAttribute('href', '/pipeline');
  });

  it('has no accessibility violations', async () => {
    const { container } = render(<GateOnePager projectId="proj-1" />);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('GateOnePager for a recorded gate review', () => {
  /** A Conditional Go at Gate 3, taken when the project was worth $1.5M; it is in development now. */
  const decision = review({
    id: 'gr-1',
    decision: 'conditional-go',
    rationale: 'The customer trial passed.',
    mustMeet: [{ criterion: 'Customer need confirmed', met: true }, { criterion: 'Patent checked', met: false }],
    shouldMeet: [{ criterion: 'Margin target met', score: 7 }],
    conditions: [{ id: 'c1', text: 'Second source signed', owner: 'Ingrid', dueDate: '2027-01-31' }],
    attendees: [{ id: 'a1', name: 'B. Gatekeeper', role: 'Sponsor', signedOff: true }, { id: 'a2', name: 'C. Finance', role: 'Finance', signedOff: false }],
    deliverables: [{ id: 'd1', label: 'Project charter', required: true, complete: true }, { id: 'd2', label: 'Resource plan', required: true, complete: false }],
    nextGateDate: '2027-06-01',
    after: { stage: 'development', gateNumber: 3, status: 'active' },
    snapshot: { ...gateSnapshot(project(), '2026-11-20T10:00:00.000Z'), gateNumber: 3, ecv: 1_500_000, pi: 2.5, ps: 0.58, prismScore: 61.4, resourcesRemaining: 600_000 },
  });
  const now = project({ stage: 'development', gateNumber: 3 });
  const region = (name: string) => within(screen.getByRole('region', { name }));
  beforeEach(() => {
    setStore(now, [decision]);
    useStore.setState({ postLaunchReviews: [], isPostLaunchReviewsHydrated: true });
  });

  it('prints that gate, its numbers as recorded, the answers, the decision and the lines to sign', async () => {
    const { container } = render(<GateOnePager projectId="proj-1" reviewId="gr-1" />);
    expect(screen.getByText('Gate 3 Decision · Nov 20, 2026')).toBeInTheDocument();
    expect(region('Numbers When Recorded').getByText('ECV (Gate 3)').nextSibling).toHaveTextContent('$1.5M');
    expect(region('Gate 3 Criteria').getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Customer need confirmedYes', 'Patent checkedNo', 'Margin target met7 of 10',
    ]);

    const decided = region('Decision');
    expect(decided.getByText('Conditional Go')).toBeInTheDocument();
    expect(value('Rationale')).toBe('The customer trial passed.');
    expect(value('Conditions')).toBe('Second source signed · Ingrid · Due Jan 31, 2027');
    expect(value('Next gate date')).toBe('Jun 1, 2027');
    expect(value('Deliverables')).toBe('1 of 2 complete. Open: Resource plan');

    const signOff = region('Attendees and Sign-Off');
    expect(signOff.getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Name', 'Role', 'Signature', 'Date']);
    expect(signOff.getAllByRole('row').slice(1).map((row) => row.textContent)).toEqual(['B. GatekeeperSponsorSigned off', 'C. FinanceFinance']);
    expect(screen.getByText(/^Ps approximation/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('leaves three lines to sign when nobody was entered, and out what the review does not hold', () => {
    setStore(now, [review({ id: 'gr-old', decision: 'hold' })]);
    render(<GateOnePager projectId="proj-1" reviewId="gr-old" />);
    expect(region('Attendees and Sign-Off').getAllByRole('row')).toHaveLength(4);
    for (const name of ['Numbers When Recorded', 'Gate 3 Criteria']) expect(screen.queryByRole('region', { name })).toBeNull();
    for (const term of ['Conditions', 'Next gate date', 'Deliverables']) expect(screen.queryByText(term, { selector: 'dt' })).toBeNull();
  });

  it('prints a post-launch review with its results and lessons', async () => {
    useStore.setState({
      postLaunchReviews: [{
        id: 'plr-1', projectId: 'proj-1', reviewType: 'final', metFinancialObjectives: false,
        projectedTotalCost: 500_000, actualTotalCost: 600_000, lessonsLearned: 'Sample two months earlier.', retrospectiveNotes: 'Book the line first.',
        lessonTags: ['timeline'], reviewedBy: 'Reviewer', reviewedAt: '2027-02-01', createdAt: '2027-02-01T00:00:00.000Z', updatedAt: '2027-02-01T00:00:00.000Z',
      }],
    });
    const { container } = render(<GateOnePager projectId="proj-1" reviewId="plr-1" />);
    expect(screen.getByText('Final Post-Launch Review · Feb 1, 2027')).toBeInTheDocument();
    expect(region('Results').getByRole('row', { name: /^Development cost/ })).toHaveTextContent('$500,000$600,000');
    expect(region('Results').getByText('20.0% over plan')).toBeInTheDocument();
    expect(screen.getByText('Objectives Missed')).toBeInTheDocument();
    for (const text of ['Sample two months earlier.', 'Book the line first.', 'timeline']) expect(region('Lessons').getByText(text)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('says so when the review is gone, or belongs to another project', () => {
    setStore(now, [{ ...decision, projectId: 'other' }]);
    render(<GateOnePager projectId="proj-1" reviewId="gr-1" />);
    expect(screen.getByText(/This review is no longer recorded\./)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open the sheet for the coming gate' })).toHaveAttribute('href', '/pipeline/proj-1/one-pager');
  });

  it('waits for the reviews before it says a review is gone', () => {
    setStore(now, []);
    useStore.setState({ isGateReviewsHydrated: false, loadGateReviews: async () => {} });
    render(<GateOnePager projectId="proj-1" reviewId="gr-1" />);
    expect(screen.queryByText(/no longer recorded/)).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Loading the review...');
  });
});
