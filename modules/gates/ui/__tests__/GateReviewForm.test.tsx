import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { useStore } from '@/composition/store';
import { resetPrismProjectWriteQueueForTests } from '@/modules/projects/state';
import { GateReviewForm } from '../GateReviewForm';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';

const { recordGateDecision } = useStore.getState();

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

describe('GateReviewForm — canvas warning surface (B-1)', () => {
  beforeEach(() => {
    useStore.setState({
      recordGateDecision: vi.fn(),
    });
  });

  function setProject(opts: Parameters<typeof makeProject>[0]) {
    useStore.setState({
      prismProjects: [{ ...makeProject(opts), id: 'p1' }],
    });
  }

  it('renders amber "Project brief incomplete" warning when canvas missing required fields', () => {
    setProject({ gate: 3, canvasCompleteness: 'partial' });
    render(<GateReviewForm projectId="p1" gateNumber={3} />);

    expect(screen.getByText(/Project brief incomplete for Gate 3/)).toBeInTheDocument();
    // Two of three Gate-3-only canvas fields missing in PARTIAL fixture
    expect(screen.getByText(/Technical approach/)).toBeInTheDocument();
    expect(screen.getByText(/Competitive landscape/)).toBeInTheDocument();
  });

  it('does NOT render warning when canvas is complete at the current gate', () => {
    setProject({ gate: 3, canvasCompleteness: 'complete' });
    render(<GateReviewForm projectId="p1" gateNumber={3} />);

    expect(screen.queryByText(/Project brief incomplete/)).toBeNull();
  });

  it('does NOT render warning for unsupported track (technology-development)', () => {
    setProject({ gate: 3, canvasCompleteness: 'empty', trackType: 'technology-development' });
    render(<GateReviewForm projectId="p1" gateNumber={3} />);

    expect(screen.queryByText(/Project brief incomplete/)).toBeNull();
  });

  it('does NOT render warning for unsupported variant (xpress)', () => {
    setProject({ gate: 3, canvasCompleteness: 'empty', processVariant: 'xpress' });
    render(<GateReviewForm projectId="p1" gateNumber={3} />);

    expect(screen.queryByText(/Project brief incomplete/)).toBeNull();
  });

  it('does NOT render warning when project.canvas is undefined (legacy data)', () => {
    setProject({ gate: 3, canvasCompleteness: 'undefined' });
    render(<GateReviewForm projectId="p1" gateNumber={3} />);

    expect(screen.queryByText(/Project brief incomplete/)).toBeNull();
  });

  it('warning includes color+icon (AlertTriangle) per CLAUDE.md a11y rule', () => {
    setProject({ gate: 3, canvasCompleteness: 'partial' });
    render(<GateReviewForm projectId="p1" gateNumber={3} />);

    const warning = screen.getByRole('status');
    // Lucide icons render as inline SVG inside the warning
    expect(warning.querySelector('svg')).not.toBeNull();
    expect(warning.textContent).toMatch(/Project brief incomplete/);
  });
});

describe('GateReviewForm decision', () => {
  // Full process at business case: this review is Gate 3, and Gates 4 and 5 follow.
  beforeEach(() => {
    useStore.setState({ recordGateDecision, gateReviews: [], prismProjects: [{ ...makeProject({ gate: 2 }), id: 'p1' }] });
    vi.mocked(toast.success).mockClear();
  });

  afterEach(() => resetPrismProjectWriteQueueForTests());

  const fillRationale = () => userEvent.type(screen.getByLabelText(/Rationale/), 'Business case holds up under review.');
  const submit = () => userEvent.click(screen.getByRole('button', { name: 'Record Review' }));

  it('preselects no decision, and asks for one', async () => {
    render(<GateReviewForm projectId="p1" gateNumber={3} />);
    for (const radio of screen.getAllByRole('radio')) expect(radio).toHaveAttribute('aria-checked', 'false');

    await fillRationale();
    await submit();

    expect(await screen.findByText('Choose a decision')).toBeInTheDocument();
    expect(useStore.getState().gateReviews).toEqual([]);
  });

  it('announces the decision the reviewer picks', async () => {
    render(<GateReviewForm projectId="p1" gateNumber={3} />);

    await userEvent.click(screen.getByRole('radio', { name: 'Kill' }));

    expect(screen.getByRole('radio', { name: 'Kill' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('Selected: kill')).toBeInTheDocument();
  });

  it('a Go needs the next gate date, then moves the project and names the effect', async () => {
    const { container } = render(<GateReviewForm projectId="p1" gateNumber={3} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Go' }));
    await fillRationale();
    await submit();
    expect(await screen.findByText('Next gate date is required')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await userEvent.type(screen.getByLabelText('Next gate date'), '2027-03-01');
    await submit();

    const [review] = useStore.getState().gateReviews;
    expect(review).toMatchObject({ gateNumber: 3, decision: 'go', nextGateDate: '2027-03-01' });
    expect(useStore.getState().prismProjects[0]).toMatchObject({ stage: 'development', gateNumber: 3 });
    expect(toast.success).toHaveBeenCalledWith('Gate 3: Go. Now in Development.');
  });

  it('a Recycle asks where to return, starting at the current stage', async () => {
    render(<GateReviewForm projectId="p1" gateNumber={3} />);
    expect(screen.queryByRole('combobox', { name: 'Return to stage' })).toBeNull();

    await userEvent.click(screen.getByRole('radio', { name: 'Recycle' }));

    expect(screen.getByRole('combobox', { name: 'Return to stage' })).toHaveTextContent('Business Case');
  });

  it('records one decision when Record Review is clicked twice', async () => {
    render(<GateReviewForm projectId="p1" gateNumber={3} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Hold' }));
    await fillRationale();

    await userEvent.dblClick(screen.getByRole('button', { name: 'Record Review' }));

    expect(useStore.getState().gateReviews).toHaveLength(1);
    expect(toast.success).toHaveBeenCalledWith('Gate 3: Hold. Project on hold.');
  });
});
