import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { gateSnapshot } from '@/modules/gates/model/decision-outcome';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import { PS_DISCLAIMER } from '@/modules/prism/model';
import { deriveFinancials, type PrismProject } from '@/modules/projects/model';
import { resetPrismProjectWriteQueueForTests } from '@/modules/projects/state';
import { TERMS } from '@/shared/lib/terms';
import { toast } from 'sonner';
import { GateMonitorCard, GateMonitorPanel } from '../GateMonitor';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() } }));

/** Gate 3, in development: Gate 4 was due Nov 30. */
const late = makeProject({ id: 'cpe', name: 'Chemically Recycled PE', projectedGateDates: { '4': '2026-11-30' } });
const quiet = makeProject({ id: 'quiet', name: 'Quiet Project' });

/** The Go that opened development, its plan ECV $2.0M against $1.1M now. */
function planReview(project: PrismProject, overrides: Partial<GateReviewRecord['snapshot']> = {}): GateReviewRecord {
  return {
    id: 'g3', projectId: project.id, gateNumber: 3, reviewDate: '2026-02-24', attendees: [], deliverables: [],
    decision: 'go', rationale: 'Resourced against the plan.', mustMeet: [], shouldMeet: [],
    snapshot: { ...gateSnapshot(project, '2026-02-24T10:00:00.000Z'), ecv: 2000000, ...overrides },
    createdAt: '2026-02-24T10:00:00.000Z', updatedAt: '2026-02-24T10:00:00.000Z',
  };
}

const updatePrismProject = vi.fn();
const { recordGateDecision } = useStore.getState();

function setStore(projects: PrismProject[], reviews: GateReviewRecord[] = []) {
  useStore.setState({
    prismProjects: projects,
    gateReviews: reviews,
    isGateReviewsHydrated: true,
    loadGateReviews: vi.fn(),
    updatePrismProject,
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-10T10:00:00Z'));
  updatePrismProject.mockClear();
});
afterEach(() => vi.useRealTimers());

describe('GateMonitorCard', () => {
  it('titles itself from the flagged projects and lists each with its signals, in text and icon', async () => {
    setStore([quiet, late]);
    const { container } = render(<GateMonitorCard projects={[quiet, late]} />);

    expect(screen.getByRole('heading', { name: '1 project needs a gate review' })).toBeInTheDocument();
    const rows = within(screen.getByRole('list', { name: 'Projects to review' })).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Chemically Recycled PE');
    expect(screen.getByRole('link', { name: 'Chemically Recycled PE' })).toHaveAttribute('href', '/pipeline/cpe');
    const signal = within(rows[0]!).getByRole('listitem');
    expect(signal).toHaveTextContent('Gate 4 date passed');
    expect(signal.querySelector('svg')).not.toBeNull();
    expect(screen.queryByText('Quiet Project')).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('opens the review of a flagged project, for the gate it is due at', async () => {
    setStore([late]);
    render(<GateMonitorCard projects={[late]} />);

    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(screen.getByRole('button', { name: 'Record decision for Chemically Recycled PE' }));

    const dialog = await screen.findByRole('dialog', { name: 'Gate 4 Review' });
    expect(dialog).toHaveAccessibleDescription('Chemically Recycled PE');
    expect(within(dialog).getByRole('button', { name: 'Record Review' })).toBeInTheDocument();
    expect(updatePrismProject).not.toHaveBeenCalled();
  });

  it('focuses the card once a decision takes the project off it', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setStore([late]);
    useStore.setState({ recordGateDecision });
    onTestFinished(() => resetPrismProjectWriteQueueForTests());
    function Live() {
      const projects = useStore((s) => s.prismProjects);
      return <GateMonitorCard projects={projects} />;
    }
    render(<Live />);
    await user.click(screen.getByRole('button', { name: 'Record decision for Chemically Recycled PE' }));
    await user.click(screen.getByRole('radio', { name: 'Kill' }));
    await user.click(screen.getByRole('radio', { name: 'Market' }));
    fireEvent.change(screen.getByLabelText(/^Rationale/), { target: { value: 'No customer pull for this grade.' } });
    await user.click(screen.getByRole('button', { name: 'Record Review' }));

    const title = await screen.findByRole('heading', { name: 'No project needs a gate review' });
    await waitFor(() => expect(title.parentElement).toHaveFocus());
    expect(useStore.getState().gateReviews).toMatchObject([{ projectId: 'cpe', gateNumber: 4, decision: 'kill' }]);
  });

  it('offers no decision to a role that may not change the project', () => {
    setStore([late]);
    useStore.setState({ viewerRole: 'viewer' });
    onTestFinished(() => useStore.setState({ viewerRole: null }));
    render(<GateMonitorCard projects={[late]} />);
    expect(screen.queryByRole('button', { name: /Record decision/ })).toBeNull();
  });

  it('shows a review already asked for beside the decision', () => {
    const requested = { ...late, gateReviewRequestedAt: '2026-12-08' };
    setStore([requested]);
    render(<GateMonitorCard projects={[requested]} />);

    expect(screen.getByText('Review requested Dec 8, 2026')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Record decision/ })).toBeInTheDocument();
  });

  it('says so when no project needs a review', () => {
    setStore([quiet]);
    render(<GateMonitorCard projects={[quiet]} />);
    expect(screen.getByRole('heading', { name: 'No project needs a gate review' })).toBeInTheDocument();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('puts the Ps disclaimer under a Ps signal', () => {
    const scored = makeProject({
      id: 'ps',
      name: 'Ps Drop',
      prismEvaluations: [{
        id: 'e', projectId: 'ps', name: 'Gate 3', mode: 'individual', raters: [], raterScores: [],
        calculations: { mainScores: {}, scoredCriteria: 7, totalScore: 70, ps: 60, psModel: 'lookup' },
        createdAt: '2026-02-24T10:00:00.000Z', updatedAt: '2026-02-24T10:00:00.000Z',
      }],
    });
    setStore([scored], [planReview(scored, { ecv: 1112500, ps: 0.75 })]);
    render(<GateMonitorCard projects={[scored]} />);

    const signals = within(screen.getByRole('list', { name: 'Signals for Ps Drop' }));
    expect(signals.getByRole('listitem')).toHaveTextContent('Ps (PRISM estimate) down 15 points from plan');
    expect(screen.getByText(PS_DISCLAIMER)).toBeInTheDocument();
  });
});

describe('GateMonitorPanel', () => {
  it('requests a gate review, dated today, focuses the request it made and offers Undo', async () => {
    // The store saves the request, so the panel shows it as on the page.
    updatePrismProject.mockImplementation((id: string, patch: Partial<PrismProject>) =>
      useStore.setState((state) => ({ prismProjects: state.prismProjects.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
    );
    setStore([late]);
    function Live() {
      const project = useStore((s) => s.prismProjects[0]!);
      return <GateMonitorPanel project={project} />;
    }
    render(<Live />);

    screen.getByRole('button', { name: 'Request gate review for Chemically Recycled PE' }).focus();
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).keyboard('{Enter}');

    expect(updatePrismProject).toHaveBeenCalledWith('cpe', { gateReviewRequestedAt: '2026-12-10' });
    expect(screen.getByText('Review requested Dec 10, 2026').parentElement).toHaveFocus();
    const [message, options] = vi.mocked(toast.success).mock.calls.at(-1)!;
    expect(message).toBe('Gate review requested for Chemically Recycled PE.');
    const action = (options as { action: { label: string; onClick: () => void } }).action;
    expect(action.label).toBe('Undo');
    act(() => action.onClick());
    expect(updatePrismProject).toHaveBeenLastCalledWith('cpe', { gateReviewRequestedAt: undefined });
    updatePrismProject.mockReset();

    // A colleague's request, later, while this person types elsewhere on the page.
    const elsewhere = document.body.appendChild(document.createElement('textarea'));
    onTestFinished(() => elsewhere.remove());
    elsewhere.focus();
    act(() => useStore.setState((state) => ({ prismProjects: state.prismProjects.map((p) => ({ ...p, gateReviewRequestedAt: '2026-12-11' })) })));
    expect(screen.getByText('Review requested Dec 11, 2026')).toBeInTheDocument();
    expect(elsewhere).toHaveFocus();
  });

  it('offers no request to a role that may not change the project', () => {
    setStore([late]);
    useStore.setState({ viewerRole: 'viewer' });
    onTestFinished(() => useStore.setState({ viewerRole: null }));
    render(<GateMonitorPanel project={late} />);
    expect(screen.queryByRole('button', { name: /Request gate review/ })).toBeNull();
  });

  it('compares the plan agreed at the gate with now, and lists the signals', async () => {
    setStore([late], [planReview(late)]);
    const { container } = render(<GateMonitorPanel project={late} />);

    const ecv = screen.getByRole('row', { name: /^ECV/ });
    expect(within(ecv).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['$2.0M', '$1.1M', '-44%']);
    expect(screen.getByRole('columnheader', { name: 'Gate 3 plan' })).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Signals' })).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'ECV down 44% from plan',
      'Gate 4 date passed',
    ]);
    expect(screen.getByRole('button', { name: 'Request gate review for Chemically Recycled PE' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('names what each ECV and PI counts once money is spent, down to the two figures the rest of the app shows', () => {
    // Pd slipped to 40% with $500K of the $600K Development estimate spent: $496K with that money counted, $996K without.
    const base = makeProject({ id: 'spent', name: 'Spent Project' });
    const financials = { ...base.financials, probabilityDevelopmentSuccess: 0.4, actualCostByStage: { development: 500_000 } };
    const spent = { ...base, financials: deriveFinancials({ ...base, financials }) };
    setStore([spent], [planReview(base)]);
    render(<GateMonitorPanel project={spent} />);

    const rows = screen.getAllByRole('row').slice(1).map((row) => [within(row).getByRole('rowheader').textContent, ...within(row).getAllByRole('cell').map((cell) => cell.textContent)]);
    expect(rows).toEqual([
      ['ECV counting money spent', '$2.0M', '$496K', '-75%'],
      ['PI counting money spent', '0.62', '0.28', '-55%'],
      ['Ps (PRISM estimate)', '—', '—', '—'],
      ['PRISM score', '—', '—', '—'],
      ['ECV without money spent', '—', '$996K', '—'],
      ['PI without money spent', '—', '0.77', '—'],
    ]);
    expect(within(screen.getByRole('list', { name: 'Signals' })).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'ECV down 75% from plan, counting money spent',
      'PI down 55% from plan, counting money spent',
    ]);
  });

  it('defines the terms in its signals', async () => {
    setStore([late], [planReview(late)]);
    render(<GateMonitorPanel project={late} />);
    fireEvent.focus(within(screen.getByRole('list', { name: 'Signals' })).getByRole('button', { name: 'ECV' }));
    expect(screen.getByRole('tooltip')).toHaveTextContent(TERMS.ECV);
  });

  it('shows the Ps row in whole percents and whole points, as every Ps on screen', () => {
    const scored = makeProject({
      id: 'ps-row',
      name: 'Ps Row',
      prismEvaluations: [{
        id: 'e', projectId: 'ps-row', name: 'Gate 3', mode: 'individual', raters: [], raterScores: [],
        calculations: { mainScores: {}, scoredCriteria: 7, totalScore: 70, ps: 60, psModel: 'lookup' },
        createdAt: '2026-02-24T10:00:00.000Z', updatedAt: '2026-02-24T10:00:00.000Z',
      }],
    });
    setStore([scored], [planReview(scored, { ecv: 1112500, ps: 0.7544 })]);
    render(<GateMonitorPanel project={scored} />);

    const ps = screen.getByRole('row', { name: /^Ps \(PRISM estimate\)/ });
    expect(within(ps).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['75%', '60%', '-15']);
  });

  it('takes the Ps change from the whole percents shown, with no signed zero', () => {
    const cells = (plan: number, now: number) => {
      const scored = makeProject({
        id: 'ps-change',
        name: 'Ps Change',
        prismEvaluations: [{
          id: 'e', projectId: 'ps-change', name: 'Gate 3', mode: 'individual', raters: [], raterScores: [],
          calculations: { mainScores: {}, scoredCriteria: 7, totalScore: 70, ps: now, psModel: 'lookup' },
          createdAt: '2026-02-24T10:00:00.000Z', updatedAt: '2026-02-24T10:00:00.000Z',
        }],
      });
      setStore([scored], [planReview(scored, { ecv: 1112500, ps: plan })]);
      const { unmount } = render(<GateMonitorPanel project={scored} />);
      const row = screen.getByRole('row', { name: /^Ps \(PRISM estimate\)/ });
      const text = within(row).getAllByRole('cell').map((cell) => cell.textContent);
      unmount();
      return text;
    };
    expect(cells(0.344, 35.6)).toEqual(['34%', '36%', '+2']);
    expect(cells(0.343, 34.0)).toEqual(['34%', '34%', '0']);
    expect(cells(0.34, 34.3)).toEqual(['34%', '34%', '0']);
  });

  it('shows nothing with no plan, no signal and no request', () => {
    setStore([quiet]);
    const { container } = render(<GateMonitorPanel project={quiet} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows nothing for a killed project', () => {
    const killed = { ...late, status: 'killed' as const };
    setStore([killed], [planReview(killed)]);
    const { container } = render(<GateMonitorPanel project={killed} />);
    expect(container).toBeEmptyDOMElement();
  });
});
