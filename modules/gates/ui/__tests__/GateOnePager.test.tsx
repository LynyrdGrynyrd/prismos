import { render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import { PRISM_CRITERIA } from '@/modules/prism/model';
import { calculateAllFinancials } from '@/modules/financials/model';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import { formatCurrencyShort } from '@/shared/lib/format-utils';
import type { PrismEvaluationModel } from '@/modules/projects/model';
import type { PrismProject } from '@/modules/projects/model';
import { applyPatch } from '@/shared/lib/patch';
import type { Patch } from '@/shared/lib/patch';
import { GateOnePager } from '../GateOnePager';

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
      okrs: [
        { id: 'okr-a', objective: 'Grow circular sales', keyResults: [] },
        { id: 'okr-b', objective: 'Qualify faster', keyResults: [] },
      ],
    },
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
    render(<GateOnePager projectId="proj-1" />);
    // Re-derived from the inputs at the gate under review, never the stored figure.
    const atGate3 = calculateAllFinancials(project().financials, 3);
    expect(value('ECV (Gate 3)')).toBe(formatCurrencyShort(atGate3.ecv!));
    expect(value('PI')).toBe(atGate3.productivityIndex!.toFixed(2));
    expect(value('Ps (PRISM estimate)')).toBe('58%');
    expect(value('PRISM score')).toBe('61.4 of 100');
    expect(value('Resources remaining')).toBe('$500K');
    expect(value('Readiness')).toBe('TRL 4 · MRL 4 · Pilot');
    expect(value('End markets')).toBe('Packaging');
    expect(value('OKRs')).toBe('Grow circular sales');
    expect(screen.getByText(/^Ps approximation based on published validation data \(Cooper, 2025\)/)).toBeInTheDocument();
  });

  it('flags MRL 2 or more levels behind TRL under readiness', async () => {
    setStore(project({ trl: 6 }));
    const { container } = render(<GateOnePager projectId="proj-1" />);
    const readiness = screen.getByText('Readiness', { selector: 'dt' }).nextElementSibling as HTMLElement;

    expect(within(readiness).getByText('MRL lags TRL by 2').querySelector('svg')).not.toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('names the biggest strength and weakness by impact, not by raw score', () => {
    render(<GateOnePager projectId="proj-1" />);
    expect(value('Biggest strength')).toBe('Product Advantage (+5.6)');
    expect(value('Biggest weakness')).toBe('Market Attractiveness (-3.6)');
  });

  it('never shows $0 for a Gate 1 project', () => {
    setStore(project({ stage: 'discovery', gateNumber: 1, financials: applyPatch({ ...project().financials, ecv: null }, { productivityIndex: undefined }) }));
    render(<GateOnePager projectId="proj-1" />);
    expect(value('ECV (Gate 1)')).toBe('Not computed at Gate 1');
    expect(value('PI')).toBe('Not computed');
    expect(screen.queryByText('$0')).not.toBeInTheDocument();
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

  it('says so when a gate has no criteria or the project has no scorecard', () => {
    setStore(project({ stage: 'development', gateNumber: 3, prismEvaluations: [], customerQualifications: undefined }));
    render(<GateOnePager projectId="proj-1" />);
    expect(screen.getByText('No criteria set for Gate 4.')).toBeInTheDocument();
    expect(screen.getByText('No PRISM evaluation yet.')).toBeInTheDocument();
    expect(screen.getByText('No customers in qualification.')).toBeInTheDocument();
    expect(value('Ps (PRISM estimate)')).toBe('Not scored');
    expect(screen.queryByText(/^Ps approximation/)).not.toBeInTheDocument();
  });

  it('shows the scored count, and no Ps or strengths, until all 7 criteria are scored', () => {
    const partial = { ...EVALUATION, calculations: { mainScores: { PA: 7, MA: 3, EF: 9, LMS: 5 }, scoredCriteria: 4, totalScore: null, ps: null, psModel: 'lookup' as const } };
    setStore(project({ prismEvaluations: [partial] }));
    render(<GateOnePager projectId="proj-1" />);
    expect(value('PRISM score')).toBe('4 of 7 criteria scored');
    expect(value('Ps (PRISM estimate)')).toBe('—');
    expect(screen.getByText('4 of 7 criteria scored.')).toBeInTheDocument();
    expect(screen.queryByText('Biggest strength')).not.toBeInTheDocument();
    expect(screen.queryByText(/^Ps approximation/)).not.toBeInTheDocument();
  });

  it('reviews the gate that closes the stage, with that gate’s ECV and PI (G-16)', () => {
    const p = project({ stage: 'testing', gateNumber: 4 });
    setStore(p);
    render(<GateOnePager projectId="proj-1" />);
    const atGate5 = calculateAllFinancials(p.financials, 5);
    expect(screen.getByText(/^Gate 5 Review · Testing · /)).toBeInTheDocument();
    expect(value('ECV (Gate 5)')).toBe(formatCurrencyShort(atGate5.ecv!));
    expect(value('PI')).toBe(atGate5.productivityIndex!.toFixed(2));
    expect(screen.queryByText('ECV (Gate 4)')).not.toBeInTheDocument();
  });

  it('ticks a decision recorded at the review gate, with its date (G-16)', async () => {
    setStore(project(), [review({ decision: 'hold', gateNumber: 3, reviewDate: '2026-11-20' })]);
    const { container } = render(<GateOnePager projectId="proj-1" />);
    const decision = screen.getByRole('heading', { name: 'Decision' }).parentElement!;
    const items = within(decision).getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual(['Go', 'Conditional Go', 'Kill', 'Hold · Recorded Nov 20, 2026', 'Recycle']);
    expect(items[3]!.querySelector('svg')).not.toBeNull();
    expect(items.filter((li) => li.querySelector('svg'))).toHaveLength(1);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('leaves every box blank when the latest decision was at another gate (G-16)', () => {
    setStore(project(), [review({ decision: 'go', gateNumber: 2 })]);
    render(<GateOnePager projectId="proj-1" />);
    const decision = screen.getByRole('heading', { name: 'Decision' }).parentElement!;
    expect(within(decision).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Go', 'Conditional Go', 'Kill', 'Hold', 'Recycle']);
    expect(within(decision).queryByText(/Recorded/)).not.toBeInTheDocument();
  });

  it('lists the open conditions with owner, due date and status, and the next review date (G-16)', () => {
    const conditions = [
      { id: 'c-late', text: 'Plant trial at the converter', owner: 'Priya', dueDate: '2020-01-31' },
      { id: 'c-done', text: 'Food-contact letter', owner: 'Sam', dueDate: '2020-01-31', metAt: '2020-01-15T00:00:00Z' },
    ];
    setStore(project({ nextGateDate: '2027-03-15' }), [review({ decision: 'conditional-go', gateNumber: 2, conditions })]);
    render(<GateOnePager projectId="proj-1" />);
    const conditionsCell = screen.getByText('Conditions', { selector: 'dt' }).nextElementSibling as HTMLElement;
    expect(within(conditionsCell).getByText('Plant trial at the converter')).toBeInTheDocument();
    expect(conditionsCell.textContent).toContain('Priya · Due Jan 31, 2020');
    expect(within(conditionsCell).getByText('Overdue')).toBeInTheDocument();
    expect(within(conditionsCell).queryByText('Food-contact letter')).not.toBeInTheDocument();
    expect(value('Next review')).toBe('Mar 15, 2027');
  });

  it('keeps blank lines for paper when there are no conditions or next review date (G-16)', () => {
    render(<GateOnePager projectId="proj-1" />);
    expect(value('Conditions')).toBe('');
    expect(value('Next review')).toBe('');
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
