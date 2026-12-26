import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { PS_DISCLAIMER } from '@/modules/prism/model';
import type { PrismCalculations, PrismEvaluationModel, PrismProject } from '@/modules/projects/model';
import { resetPrismProjectWriteQueueForTests } from '@/modules/projects/state';
import { SPARK_ITEM_IDS } from '@/modules/strategy/model';
import { TERMS } from '@/shared/lib/terms';
import { ProjectBand } from '../ProjectBand';

const evaluation = (calculations: PrismCalculations): PrismEvaluationModel => ({
  id: 'eval-1',
  projectId: 'proj-1',
  name: 'Baseline',
  mode: 'individual',
  raters: [],
  raterScores: [],
  calculations,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});
const COMPLETE = evaluation({ mainScores: {}, scoredCriteria: 7, totalScore: 68.6, ps: 61.2, psModel: 'lookup' });
const PARTIAL = evaluation({ mainScores: { PA: 8 }, scoredCriteria: 4, totalScore: null, ps: null, psModel: 'lookup' });
const NO_CASH_FLOW = { ...makeProject().financials, cashFlows: [], ecv: null };

const onEdit = vi.fn();
const onPostLaunchReview = vi.fn();
const band = (overrides: Partial<PrismProject> = {}) =>
  render(<ProjectBand project={makeProject({ prismEvaluations: [COMPLETE], ...overrides })} onEdit={onEdit} onPostLaunchReview={onPostLaunchReview} />);

/** Every figure as "label: value (note)". */
const figures = () =>
  Object.fromEntries(
    screen.getAllByRole('term').map((term) => {
      const said = [];
      for (let el = term.nextElementSibling; el; el = el.nextElementSibling) said.push(el.textContent);
      return [term.textContent, said.join(' | ')];
    }),
  );
const step = () => screen.getByText('Next step').nextElementSibling!;

describe('ProjectBand', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useStore.setState({ prismProjects: [], gateReviews: [], isGateReviewsHydrated: true, loadGateReviews: vi.fn(), postLaunchReviews: [], scorecards: [] });
  });

  // Robo-Picker at Gate 3: ECV $1,112,500, a 30% chance to earn more than it still costs.
  it('answers with stage, status, ECV, chance of a gain, PI, PRISM score, Ps and the next gate', async () => {
    const { container } = band({ nextGateDate: '2027-03-10' });
    expect(screen.getByText('Development')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('Adjacent · Commercial track · Full process')).toBeInTheDocument();
    expect(figures()).toEqual({
      ECV: '$1.1M | On average, Gate 3 formula',
      'Chance of a gain': '30%',
      PI: '0.62 | ECV per dollar still to spend',
      'PRISM score': '68.6 | of 100',
      // Pc 0.6 × Pd 0.625 × Pv 0.8 = 30%: the two disagree on whether success is likely.
      'Ps (PRISM estimate)': '61% | The stage chances give 30%',
      'Next gate': 'Gate 4 | Mar 10, 2027',
    });
    expect(screen.getByText(PS_DISCLAIMER)).toBeInTheDocument();
    expect(step()).toHaveTextContent('Record the Gate 4 decision');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('opens a definition from each chance that says what it comes from, so the two need not agree', () => {
    band();
    for (const term of ['Chance of a gain', 'Ps (PRISM estimate)'] as const) {
      const word = screen.getByRole('button', { name: term });
      fireEvent.focus(word);
      expect(screen.getByRole('tooltip')).toHaveTextContent(TERMS[term]);
      fireEvent.blur(word);
    }
    // The money side leaves the PRISM score out, and the PRISM side the money.
    expect(TERMS['Chance of a gain']).toContain('PRISM score plays no part');
    expect(TERMS['Ps (PRISM estimate)']).toContain('payoff and costs on the Financials page play no part');
  });

  it('claims no number that is not there, and links to where the first one is entered', () => {
    band({ prismEvaluations: [PARTIAL], financials: NO_CASH_FLOW });
    expect(figures()).toMatchObject({
      ECV: '— | Needs a cash flow',
      'Chance of a gain': '—',
      PI: '—',
      'PRISM score': '— | 4 of 7 scored',
      'Ps (PRISM estimate)': '—',
    });
    expect(screen.queryByText(PS_DISCLAIMER)).toBeNull();
    expect(step()).toHaveTextContent('Enter a cash flow');
    expect(step()).toHaveAttribute('href', '/pipeline/proj-1/financials');
  });

  it('asks to finish a scorecard once the money is in', () => {
    band({ prismEvaluations: [PARTIAL] });
    expect(step()).toHaveTextContent('Finish PRISM');
    expect(step()).toHaveAttribute('href', '/pipeline/proj-1/prism');
  });

  it('marks a negative ECV with an icon and a word', () => {
    band({ financials: { ...makeProject().financials, ecv: -508_000 } });
    expect(figures()['ECV']).toBe('-$508K | Negative on average, Gate 3 formula');
    expect(screen.getByText('-$508K').querySelector('svg')).not.toBeNull();
  });

  it('names the formula of the stage, where a variant holds no gate for it', () => {
    band({ processVariant: 'xpress', stage: 'testing' });
    expect(figures()['ECV']).toMatch(/Gate 4 formula$/);
  });

  describe('the gate decision', () => {
    function LiveBand() {
      const project = useStore((s) => s.prismProjects[0]!);
      return <ProjectBand project={project} onEdit={onEdit} onPostLaunchReview={onPostLaunchReview} />;
    }
    const decide = () => screen.getByRole('button', { name: 'Record the Gate 4 decision' });
    beforeEach(() => useStore.setState({ prismProjects: [makeProject({ prismEvaluations: [COMPLETE] })] }));

    it('is recorded in place, and hands focus to the summary when the button goes', async () => {
      onTestFinished(() => resetPrismProjectWriteQueueForTests());
      const user = userEvent.setup();
      render(<LiveBand />);
      await user.click(decide());
      const dialog = await screen.findByRole('dialog', { name: 'Gate 4 Review' });
      await user.click(within(dialog).getByRole('radio', { name: 'Kill' }));
      await user.click(within(dialog).getByRole('radio', { name: 'Market' }));
      fireEvent.change(within(dialog).getByLabelText(/Rationale/), { target: { value: 'No customer pull for this grade.' } });
      await user.click(within(dialog).getByRole('button', { name: 'Record Review' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(screen.getByText('Killed')).toBeInTheDocument();
      expect(screen.queryByText('Next step')).toBeNull();
      await waitFor(() => expect(screen.getByRole('region', { name: 'Summary' })).toHaveFocus());
    });

    it('waits for the gate reviews, whose open conditions it carries', () => {
      useStore.setState({ isGateReviewsHydrated: false });
      render(<LiveBand />);
      expect(decide()).toBeDisabled();
    });
  });

  it('takes the planned date of the next gate until its review has one, and offers to set a missing one', async () => {
    const { unmount } = band({ projectedGateDates: { '4': '2027-02-01' } });
    expect(figures()['Next gate']).toBe('Gate 4 | Feb 1, 2027');
    unmount();

    band();
    const set = screen.getByRole('link', { name: 'Set a date' });
    expect(set).toHaveAttribute('href', '/pipeline/proj-1?edit=next-gate');
    await userEvent.click(set);
    expect(onEdit).toHaveBeenCalledExactlyOnceWith('next-gate');
  });

  it('opens the stage in the form where no gate stands in the way', async () => {
    band({ processVariant: 'lite' });
    expect(step()).toHaveTextContent('Move to Testing');
    await userEvent.click(step());
    expect(onEdit).toHaveBeenCalledExactlyOnceWith('stage');
  });

  it('gives an AI-adoption project its SPARK score, and no PRISM figure, PI or chance', () => {
    band({ trackType: 'ai-adoption', processVariant: 'rapid', gateNumber: 2, financials: NO_CASH_FLOW });
    expect(figures()).toEqual({ ECV: '— | Not computed for AI-adoption projects', 'SPARK score': '—', 'Next gate': 'Gate 3 | Set a date' });
    expect(step()).toHaveTextContent('Score SPARK');
  });

  it("shows SPARK's standing score with its gate, and asks for the gate under review's own", () => {
    const at = (gateNumber: number) => ({
      id: `sc-${gateNumber}`,
      projectId: 'proj-1',
      kind: 'spark-2025' as const,
      gateNumber,
      raters: [{ id: 'g1', name: 'Gatekeeper', role: 'gatekeeper' as const, scores: Object.fromEntries(SPARK_ITEM_IDS.map((id) => [id, 8])), scoredAt: '2026-01-01T00:00:00.000Z' }],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    const tool = { trackType: 'ai-adoption', processVariant: 'rapid', gateNumber: 2, financials: NO_CASH_FLOW } as const;
    useStore.setState({ scorecards: [at(2)] });
    const { unmount } = band(tool);
    expect(figures()['SPARK score']).toBe('80.0 | of 100, Gate 2');
    expect(step()).toHaveTextContent('Score SPARK');
    unmount();

    useStore.setState({ scorecards: [at(2), at(3)] });
    band(tool);
    expect(step()).toHaveTextContent('Record the Gate 3 decision');
  });

  it('offers each role only the step it may take', () => {
    onTestFinished(() => useStore.setState({ viewerRole: null }));
    useStore.setState({ viewerRole: 'evaluator' });
    const { unmount } = band();
    expect(screen.queryByText('Next step')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Set a date' })).toBeNull();
    unmount();
    band({ prismEvaluations: [] });
    expect(step()).toHaveTextContent('Score PRISM');
  });
});
