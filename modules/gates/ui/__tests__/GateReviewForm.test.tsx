import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { resetPrismProjectWriteQueueForTests } from '@/modules/projects/state';
import { GateReviewForm } from '../GateReviewForm';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import { MATERIALS_PROJECTS } from '@/composition/demo/demo-materials';
import { PS_DISCLAIMER, PS_PRISM_LABEL } from '@/modules/prism/model';
import { AI_ADOPTION_NO_ECV } from '@/modules/projects/model';

const { recordGateDecision } = useStore.getState();

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() },
}));

/** Puts the text in at once; a keystroke at a time is slow in jsdom. */
const fill = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
/** Every must-meet at Yes, as a Go needs. */
const allMet = () => userEvent.click(screen.getByRole('button', { name: 'All met' }));

// The form keeps a draft in the browser; no test starts from another's.
beforeEach(() => localStorage.clear());

describe('GateReviewForm — canvas warning surface', () => {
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
    // What is missing, and no helper text after it.
    expect(screen.queryByText(/recommended|informs PRISM/)).toBeNull();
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

  it('warns for an XPress project too, against its own Gate 3 fields', () => {
    setProject({ gate: 3, canvasCompleteness: 'empty', processVariant: 'xpress' });
    render(<GateReviewForm projectId="p1" gateNumber={3} />);

    expect(screen.getByText(/Project brief incomplete for Gate 3/)).toBeInTheDocument();
    expect(screen.getByText(/Missing: Value proposition\./)).toBeInTheDocument();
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

  const fillRationale = async () => fill(screen.getByLabelText(/Rationale/), 'Business case holds up under review.');
  const submit = () => userEvent.click(screen.getByRole('button', { name: 'Record Review' }));

  it('preselects no decision, and asks for one', async () => {
    render(<GateReviewForm projectId="p1" gateNumber={3} />);
    for (const radio of within(screen.getByRole('radiogroup', { name: 'Gate decision' })).getAllByRole('radio')) {
      expect(radio).toHaveAttribute('aria-checked', 'false');
    }

    await fillRationale();
    await submit();

    expect(await screen.findByText('Choose a decision')).toBeInTheDocument();
    expect(useStore.getState().gateReviews).toEqual([]);
  });

  it('shows its errors in the destructive token, readable in dark', async () => {
    render(<GateReviewForm projectId="p1" gateNumber={3} />);
    await submit();

    const alerts = await screen.findAllByRole('alert');
    expect(alerts.length).toBeGreaterThan(1);
    for (const alert of alerts) {
      expect(alert).toHaveClass('text-destructive');
      expect(alert).not.toHaveClass('text-red-600');
    }
  });

  it('ties a missing review date to its input and announces it', async () => {
    render(<GateReviewForm projectId="p1" gateNumber={3} />);
    await userEvent.clear(screen.getByLabelText(/^Review Date/));
    await submit();

    const date = screen.getByLabelText(/^Review Date/);
    await waitFor(() => expect(date).toHaveAccessibleDescription('Date is required'));
    expect(date).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toContain('Date is required');
  });

  it('gives the decision one tab stop, and the arrows move it', async () => {
    render(<GateReviewForm projectId="p1" gateNumber={3} />);
    const radios = within(screen.getByRole('radiogroup', { name: 'Gate decision' })).getAllByRole('radio');
    expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1, -1, -1]);

    radios[0]!.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(radios[1]).toHaveFocus();
    expect(radios[1]).toHaveAttribute('aria-checked', 'true');
    expect(radios.map((r) => r.tabIndex)).toEqual([-1, 0, -1, -1, -1]);

    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(radios[4]).toHaveFocus();
    expect(radios[4]).toHaveAttribute('aria-checked', 'true');
  });

  it('a Go needs the next gate date, then moves the project and names the effect', async () => {
    render(<GateReviewForm projectId="p1" gateNumber={3} />);
    await allMet();
    await userEvent.click(screen.getByRole('radio', { name: 'Go' }));
    await fillRationale();
    await submit();
    expect(await screen.findByText('Next gate date is required')).toBeInTheDocument();

    fill(screen.getByLabelText(/^Next gate date/), '2027-03-01');
    await submit();

    const [review] = useStore.getState().gateReviews;
    expect(review).toMatchObject({ gateNumber: 3, decision: 'go', nextGateDate: '2027-03-01' });
    expect(useStore.getState().prismProjects[0]).toMatchObject({ stage: 'development', gateNumber: 3 });
    expect(toast.success).toHaveBeenCalledWith('Gate 3: Go. Now in Development.', expect.anything());
  });

  it('a Recycle asks where to return, starting at the current stage', async () => {
    render(<GateReviewForm projectId="p1" gateNumber={3} />);
    expect(screen.queryByRole('combobox', { name: 'Return to stage' })).toBeNull();

    await userEvent.click(screen.getByRole('radio', { name: 'Recycle' }));

    expect(screen.getByRole('combobox', { name: 'Return to stage' })).toHaveTextContent('Business Case');
  });

  it('a Kill asks for its reason, then says where the project went', async () => {
    const { container } = render(<GateReviewForm projectId="p1" gateNumber={3} />);
    const reasons = () => screen.queryByRole('radiogroup', { name: 'Reason' });
    expect(reasons()).toBeNull();
    await userEvent.click(screen.getByRole('radio', { name: 'Kill' }));
    for (const radio of within(reasons()!).getAllByRole('radio')) expect(radio).toHaveAttribute('aria-checked', 'false');
    await fillRationale();
    await submit();

    expect(reasons()).toHaveAccessibleDescription('Choose a reason');
    expect(within(reasons()!).getByRole('radio', { name: 'Technical' })).toHaveFocus();
    expect(await axe(container)).toHaveNoViolations();
    expect(useStore.getState().gateReviews).toEqual([]);

    await userEvent.click(screen.getByRole('radio', { name: 'Licensed out' }));
    await submit();
    expect(useStore.getState().gateReviews).toMatchObject([{ decision: 'kill', after: { status: 'killed', killReason: 'licensed-out' } }]);
    expect(useStore.getState().prismProjects[0]).toMatchObject({ status: 'killed', killReason: 'licensed-out' });
    expect(toast.success).toHaveBeenCalledWith('Gate 3: Kill. Project licensed out.', expect.anything());
  });

  it('lists Conditional Go among the decisions', () => {
    render(<GateReviewForm projectId="p1" gateNumber={3} />);
    const decisions = screen.getByRole('radiogroup', { name: 'Gate decision' });
    expect(within(decisions).getAllByRole('radio').map((r) => r.textContent)).toEqual(['Go', 'Conditional Go', 'Kill', 'Hold', 'Recycle']);
  });

  describe('Conditional Go', () => {
    // Radix Select calls these, and jsdom lacks them.
    beforeAll(() => {
      Element.prototype.hasPointerCapture = () => false;
      Element.prototype.releasePointerCapture = () => undefined;
    });
    const converter = { id: 'cq-1', customer: 'Converter', stage: 'lab-trial' as const, trials: [] };
    beforeEach(() => {
      useStore.setState({ prismProjects: [{ ...makeProject({ gate: 2 }), id: 'p1', customerQualifications: [converter] }] });
    });

    const pickConditionalGo = async () => {
      await allMet();
      await userEvent.click(screen.getByRole('radio', { name: 'Conditional Go' }));
      await fillRationale();
      fill(screen.getByLabelText(/^Next gate date/), '2027-03-01');
    };
    const addCondition = async (text: string, owner: string, due: string) => {
      fill(screen.getByLabelText(/^Condition( \*)?$/), text);
      fill(screen.getByLabelText(/^Owner/), owner);
      fill(screen.getByLabelText(/^Due date/), due);
      await userEvent.click(screen.getByRole('button', { name: 'Add condition' }));
    };

    it('needs at least one condition', async () => {
      render(<GateReviewForm projectId="p1" gateNumber={3} />);
      await pickConditionalGo();
      expect(screen.getByRole('button', { name: 'Add condition' })).toBeDisabled();
      await submit();

      expect(await screen.findByText('Add at least one condition')).toBeInTheDocument();
      expect(useStore.getState().gateReviews).toEqual([]);

      await addCondition('Feedstock contract signed', 'Ingrid', '2027-01-31');
      expect(screen.queryByText('Add at least one condition')).toBeNull();
    });

    it('lists added conditions after the Add button, so a new row moves nothing under the pointer', async () => {
      render(<GateReviewForm projectId="p1" gateNumber={3} />);
      await pickConditionalGo();
      await addCondition('Feedstock contract signed', 'Ingrid', '2027-01-31');
      const add = screen.getByRole('button', { name: 'Add condition' });
      const list = screen.getByRole('list', { name: 'Conditions' });
      expect(add.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('removes one condition and keeps the rest', async () => {
      render(<GateReviewForm projectId="p1" gateNumber={3} />);
      await pickConditionalGo();
      await addCondition('Feedstock contract signed', 'Ingrid', '2027-01-31');
      await addCondition('Second toll compounder qualified', 'Tomas', '2027-02-28');
      await userEvent.click(screen.getByRole('button', { name: 'Remove condition: Feedstock contract signed' }));
      const list = screen.getByRole('list', { name: 'Conditions' });
      expect(within(list).queryByText(/Feedstock contract signed/)).toBeNull();
      expect(within(list).getByText(/Second toll compounder qualified/)).toBeInTheDocument();
    });

    it('focuses the Condition field after Add condition, as the button disables', async () => {
      render(<GateReviewForm projectId="p1" gateNumber={3} />);
      await pickConditionalGo();
      fill(screen.getByLabelText(/^Condition( \*)?$/), 'Feedstock contract signed');
      fill(screen.getByLabelText(/^Owner/), 'Ingrid');
      fill(screen.getByLabelText(/^Due date/), '2027-01-31');
      screen.getByRole('button', { name: 'Add condition' }).focus();
      await userEvent.keyboard('{Enter}');

      expect(screen.getByRole('button', { name: 'Add condition' })).toBeDisabled();
      expect(screen.getByLabelText(/^Condition( \*)?$/)).toHaveFocus();
    });

    it('records the conditions and moves the project as a Go', async () => {
      render(<GateReviewForm projectId="p1" gateNumber={3} />);
      await pickConditionalGo();
      await addCondition('Feedstock contract signed', 'Ingrid', '2027-01-31');
      expect(screen.getByRole('list', { name: 'Conditions' })).toHaveTextContent('Feedstock contract signed');
      await submit();

      const [review] = useStore.getState().gateReviews;
      expect(review).toMatchObject({
        decision: 'conditional-go',
        nextGateDate: '2027-03-01',
        conditions: [{ text: 'Feedstock contract signed', owner: 'Ingrid', dueDate: '2027-01-31' }],
      });
      expect(review!.conditions![0]).not.toHaveProperty('qualificationLink');
      expect(useStore.getState().prismProjects[0]).toMatchObject({ stage: 'development', gateNumber: 3 });
      expect(toast.success).toHaveBeenCalledWith('Gate 3: Conditional Go. Now in Development.', expect.anything());
    });

    it('restates a condition whose customer is gone as Marked met, not a blank link', async () => {
      useStore.setState({
        gateReviews: [{
          id: 'g2', projectId: 'p1', gateNumber: 2, reviewDate: '2026-01-10', attendees: [], deliverables: [],
          decision: 'conditional-go', rationale: 'Go, on a condition.', mustMeet: [], shouldMeet: [],
          conditions: [{
            id: 'c9', text: 'Trial at a lost customer', owner: 'Priya', dueDate: '2027-06-30',
            qualificationLink: { customerQualificationId: 'cq-gone', stage: 'plant-trial' },
          }],
          createdAt: '2026-01-10T10:00:00.000Z', updatedAt: '2026-01-10T10:00:00.000Z',
        }],
      });
      render(<GateReviewForm projectId="p1" gateNumber={3} />);
      await userEvent.click(screen.getByRole('radio', { name: 'Conditional Go' }));
      await userEvent.click(screen.getByRole('button', { name: 'Restate: Trial at a lost customer' }));
      expect(screen.getByRole('combobox', { name: 'Met when' })).toHaveTextContent('Marked met');
    });

    it('links a condition to a customer reaching a stage', async () => {
      render(<GateReviewForm projectId="p1" gateNumber={3} />);
      await pickConditionalGo();
      await userEvent.click(screen.getByRole('combobox', { name: 'Met when' }));
      expect(screen.queryByRole('option', { name: 'Converter reaches Lab Trial' })).toBeNull();
      await userEvent.click(screen.getByRole('option', { name: 'Converter reaches Plant Trial' }));
      await addCondition('Plant trial at the converter', 'Priya', '2027-01-31');
      await submit();

      expect(useStore.getState().gateReviews[0]!.conditions![0]).toMatchObject({
        qualificationLink: { customerQualificationId: 'cq-1', stage: 'plant-trial' },
      });
    });
  });

  describe('open conditions from an earlier gate', () => {
    const earlier = {
      id: 'g2', projectId: 'p1', gateNumber: 2, reviewDate: '2026-01-10', attendees: [], deliverables: [],
      decision: 'conditional-go' as const, rationale: 'Go, on a condition.', mustMeet: [], shouldMeet: [],
      conditions: [{ id: 'c1', text: 'Feedstock contract signed', owner: 'Ingrid', dueDate: '2026-06-30' }],
      createdAt: '2026-01-10T10:00:00.000Z', updatedAt: '2026-01-10T10:00:00.000Z',
    };
    beforeEach(() => useStore.setState({ gateReviews: [earlier] }));

    it('block a Go until each is marked met', async () => {
      render(<GateReviewForm projectId="p1" gateNumber={3} />);
      await allMet();
      await userEvent.click(screen.getByRole('radio', { name: 'Go' }));
      await fillRationale();
      fill(screen.getByLabelText(/^Next gate date/), '2027-03-01');
      expect(screen.getByRole('list', { name: 'Open conditions' })).toHaveTextContent(/Overdue.*Feedstock contract signed/);
      expect(screen.queryByRole('button', { name: /^Restate/ })).toBeNull();
      await submit();
      expect(await screen.findByText('Mark each open condition met, or restate it under a Conditional Go')).toBeInTheDocument();
      expect(useStore.getState().gateReviews).toHaveLength(1);

      await userEvent.click(screen.getByRole('button', { name: 'Mark met: Feedstock contract signed' }));
      expect(useStore.getState().gateReviews[0]!.conditions![0]).toHaveProperty('metAt');
      expect(screen.queryByText('Mark each open condition met, or restate it under a Conditional Go')).toBeNull();
      await submit();

      expect(useStore.getState().gateReviews).toHaveLength(2);
    });

    it('stay listed once marked met, showing Met, so no row moves under a double click', async () => {
      useStore.setState({
        gateReviews: [{ ...earlier, conditions: [...earlier.conditions, { id: 'c2', text: 'Odor panel sign-off', owner: 'Ingrid', dueDate: '2026-07-31' }] }],
      });
      render(<GateReviewForm projectId="p1" gateNumber={3} />);
      await userEvent.click(screen.getByRole('radio', { name: 'Go' }));
      await userEvent.click(screen.getByRole('button', { name: 'Mark met: Feedstock contract signed' }));

      const rows = within(screen.getByRole('list', { name: 'Open conditions' })).getAllByRole('listitem');
      expect(rows.map((row) => row.textContent)).toEqual([
        expect.stringMatching(/^Met.*Feedstock contract signed/),
        expect.stringMatching(/^Overdue.*Odor panel sign-off.*Mark met/),
      ]);
      expect(screen.queryByRole('button', { name: 'Mark met: Feedstock contract signed' })).toBeNull();
    });

    it('carry over under a Conditional Go when restated with a new due date', async () => {
      render(<GateReviewForm projectId="p1" gateNumber={3} />);
      await allMet();
      await userEvent.click(screen.getByRole('radio', { name: 'Conditional Go' }));
      await fillRationale();
      fill(screen.getByLabelText(/^Next gate date/), '2027-03-01');

      await userEvent.click(screen.getByRole('button', { name: 'Restate: Feedstock contract signed' }));
      expect(screen.getByLabelText(/^Condition( \*)?$/)).toHaveValue('Feedstock contract signed');
      expect(screen.getByLabelText(/^Owner/)).toHaveValue('Ingrid');
      fill(screen.getByLabelText(/^Due date/), '2027-01-31');
      await userEvent.click(screen.getByRole('button', { name: 'Add condition' }));
      await submit();

      const recorded = useStore.getState().gateReviews[1]!;
      expect(recorded.conditions).toEqual([{ id: 'c1', text: 'Feedstock contract signed', owner: 'Ingrid', dueDate: '2027-01-31' }]);
    });
  });

  it('records one decision when Record Review is clicked twice', async () => {
    render(<GateReviewForm projectId="p1" gateNumber={3} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Hold' }));
    await fillRationale();

    await userEvent.dblClick(screen.getByRole('button', { name: 'Record Review' }));

    expect(useStore.getState().gateReviews).toHaveLength(1);
    expect(toast.success).toHaveBeenCalledWith('Gate 3: Hold. Project on hold.', expect.anything());
  });
});

describe('GateReviewForm supply and vulnerability check', () => {
  beforeEach(() => {
    useStore.setState({ recordGateDecision, gateReviews: [], prismProjects: [{ ...makeProject({ gate: 2 }), id: 'p1' }] });
  });

  afterEach(() => resetPrismProjectWriteQueueForTests());

  const group = (name: string) => screen.getByRole('radiogroup', { name });

  it('asks the seven questions at Gate 3, each Yes, No or Not applicable', () => {
    render(<GateReviewForm projectId="p1" gateNumber={3} />);
    const fieldset = screen.getByRole('group', { name: 'Supply and Vulnerability' });
    expect(within(fieldset).getAllByRole('radiogroup')).toHaveLength(7);
    expect(within(group('Regional sourcing')).getAllByRole('radio').map((r) => r.textContent)).toEqual(['Yes', 'No', 'Not applicable']);
  });

  it('asks none at Gate 1', () => {
    render(<GateReviewForm projectId="p1" gateNumber={1} />);
    expect(screen.queryByRole('group', { name: 'Supply and Vulnerability' })).not.toBeInTheDocument();
  });

  it('records the answers given, with their notes, and never blocks the decision', async () => {
    render(<GateReviewForm projectId="p1" gateNumber={3} />);
    expect(screen.queryByLabelText('Regional sourcing note')).not.toBeInTheDocument();

    await userEvent.click(within(group('Material availability')).getByRole('radio', { name: 'Yes' }));
    await userEvent.click(within(group('Regional sourcing')).getByRole('radio', { name: 'No' }));
    expect(within(group('Regional sourcing')).getByRole('radio', { name: 'No' })).toHaveAttribute('aria-checked', 'true');
    fill(screen.getByLabelText('Regional sourcing note'), '  Single supplier in Asia ');

    await userEvent.click(screen.getByRole('radio', { name: 'Hold' }));
    fill(screen.getByLabelText(/Rationale/), 'Hold until the second source is qualified.');
    await userEvent.click(screen.getByRole('button', { name: 'Record Review' }));

    const [review] = useStore.getState().gateReviews;
    expect(review?.supplyCheck).toEqual([
      { item: 'material-availability', answer: 'yes' },
      { item: 'regional-sourcing', answer: 'no', note: 'Single supplier in Asia' },
    ]);
  });

  it('clears an answer when it is clicked again', async () => {
    render(<GateReviewForm projectId="p1" gateNumber={3} />);
    const yes = within(group('Backup technical path')).getByRole('radio', { name: 'Yes' });
    await userEvent.click(yes);
    expect(yes).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(yes);
    expect(yes).toHaveAttribute('aria-checked', 'false');
    expect(screen.queryByLabelText('Backup technical path note')).not.toBeInTheDocument();
  });

  it('gives each question one tab stop, and the arrows move its answer', async () => {
    render(<GateReviewForm projectId="p1" gateNumber={3} />);
    const radios = within(group('Regional sourcing')).getAllByRole('radio');
    expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1]);

    radios[0]!.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(radios[1]).toHaveFocus();
    expect(radios[1]).toHaveAttribute('aria-checked', 'true');
    expect(radios.map((r) => r.tabIndex)).toEqual([-1, 0, -1]);
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(radios[2]).toHaveFocus();
    expect(radios[2]).toHaveAttribute('aria-checked', 'true');
  });

  it('stores no supply check when nothing is answered', async () => {
    render(<GateReviewForm projectId="p1" gateNumber={3} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Hold' }));
    fill(screen.getByLabelText(/Rationale/), 'Hold until the second source is qualified.');
    await userEvent.click(screen.getByRole('button', { name: 'Record Review' }));
    expect(useStore.getState().gateReviews[0]).not.toHaveProperty('supplyCheck');
  });
});

describe('GateReviewForm eco-design check', () => {
  beforeEach(() => {
    useStore.setState({ recordGateDecision, gateReviews: [], prismProjects: [{ ...makeProject({ gate: 3 }), id: 'p1', stage: 'development' }] });
  });

  afterEach(() => resetPrismProjectWriteQueueForTests());

  const group = (name: string) => screen.getByRole('radiogroup', { name });
  const hold = async () => {
    await userEvent.click(screen.getByRole('radio', { name: 'Hold' }));
    fill(screen.getByLabelText(/Rationale/), 'Hold until the recycled grade passes.');
    await userEvent.click(screen.getByRole('button', { name: 'Record Review' }));
  };

  it('asks the Development questions at Gate 4, with the LCA status', () => {
    render(<GateReviewForm projectId="p1" gateNumber={4} />);
    const fieldset = screen.getByRole('group', { name: 'Eco-design' });
    expect(within(fieldset).getAllByRole('radiogroup')).toHaveLength(7);
    expect(within(fieldset).getByRole('radiogroup', { name: 'Life cycle assessment done' })).toBeInTheDocument();
    expect(within(fieldset).getByRole('combobox', { name: 'LCA status' })).toHaveTextContent('Not set');
  });

  it('asks the idea-screening questions at Gate 1', () => {
    render(<GateReviewForm projectId="p1" gateNumber={1} />);
    const fieldset = screen.getByRole('group', { name: 'Eco-design' });
    expect(within(fieldset).getAllByRole('radiogroup').map((g) => g.getAttribute('aria-labelledby'))).toEqual([
      'eco-ecological-benefits',
      'eco-green-demand',
      'eco-sustainability-trends',
    ]);
  });

  it('records the answers with their notes, and the LCA status on the project', async () => {
    render(<GateReviewForm projectId="p1" gateNumber={4} />);
    await userEvent.click(within(group('Life cycle assessment done')).getByRole('radio', { name: 'Yes' }));
    await userEvent.click(within(group('Lower-impact materials chosen')).getByRole('radio', { name: 'No' }));
    fill(screen.getByLabelText('Lower-impact materials chosen note'), 'Recycled grade fails the flame test');
    await userEvent.click(screen.getByRole('combobox', { name: 'LCA status' }));
    await userEvent.click(screen.getByRole('option', { name: 'Full' }));
    await hold();

    const [review] = useStore.getState().gateReviews;
    expect(review?.ecoCheck).toEqual([
      { item: 'lower-impact-materials', answer: 'no', note: 'Recycled grade fails the flame test' },
      { item: 'full-lca', answer: 'yes' },
    ]);
    expect(useStore.getState().prismProjects[0]!.lcaStatus).toBe('full');
  });

  it('starts from the project\'s LCA status', () => {
    useStore.setState({ prismProjects: [{ ...makeProject({ gate: 3 }), id: 'p1', lcaStatus: 'preliminary' }] });
    render(<GateReviewForm projectId="p1" gateNumber={4} />);
    expect(screen.getByRole('combobox', { name: 'LCA status' })).toHaveTextContent('Preliminary');
  });

  it('can go back to Not set after choosing a status by mistake', async () => {
    render(<GateReviewForm projectId="p1" gateNumber={4} />);
    await userEvent.click(screen.getByRole('combobox', { name: 'LCA status' }));
    await userEvent.click(screen.getByRole('option', { name: 'Preliminary' }));
    await userEvent.click(screen.getByRole('combobox', { name: 'LCA status' }));
    await userEvent.click(screen.getByRole('option', { name: 'Not set' }));
    expect(screen.getByRole('combobox', { name: 'LCA status' })).toHaveTextContent('Not set');
    await hold();
    expect(useStore.getState().prismProjects[0]).not.toHaveProperty('lcaStatus');
  });

  it('asks a Lite project at Gate 5 the Development and Testing questions', () => {
    useStore.setState({ prismProjects: [{ ...makeProject({ gate: 3 }), id: 'p1', processVariant: 'lite' as const }] });
    render(<GateReviewForm projectId="p1" gateNumber={5} />);
    const fieldset = screen.getByRole('group', { name: 'Eco-design' });
    expect(within(fieldset).getAllByRole('radiogroup')).toHaveLength(12);
    expect(within(fieldset).getByRole('radiogroup', { name: 'Life cycle assessment done' })).toBeInTheDocument();
  });

  it('stores no eco-design check and leaves the LCA status alone when neither is touched', async () => {
    render(<GateReviewForm projectId="p1" gateNumber={4} />);
    await hold();
    expect(useStore.getState().gateReviews[0]).not.toHaveProperty('ecoCheck');
    expect(useStore.getState().prismProjects[0]).not.toHaveProperty('lcaStatus');
  });
});

// UX review 2026-12-15: the form asked for Go or Kill without showing the project's numbers.
describe('GateReviewForm — the numbers at the gate under review', () => {
  it('opens with ECV and PI by that gate\'s formula, and the PRISM Ps and score with the disclaimer', () => {
    const flagship = MATERIALS_PROJECTS.find((p) => p.id === 'proj-hffr-pa6')!;
    useStore.setState({ prismProjects: [flagship], recordGateDecision: vi.fn() });
    render(<GateReviewForm projectId="proj-hffr-pa6" gateNumber={5} />);

    const numbers = within(screen.getByRole('region', { name: 'At Gate 5' }));
    // Gate 5: S × Pc − C = $16,954,531 × 0.70 − $900,000 = $10,968,172; PI = that ÷ the $900,000 launch cost, all that is
    // still to spend once Testing has passed.
    expect(numbers.getByText('ECV (Gate 5)').nextSibling).toHaveTextContent('$11.0M');
    expect(numbers.getByText('PI (Gate 5)').nextSibling).toHaveTextContent('12.19');
    expect(numbers.getByText(PS_PRISM_LABEL).nextSibling).toHaveTextContent('69%');
    expect(numbers.getByText('PRISM score').nextSibling).toHaveTextContent('74.4 of 100');
    expect(numbers.getByText(PS_DISCLAIMER)).toBeInTheDocument();
  });

  it('says why an AI-adoption project has no ECV, and shows no Ps', () => {
    const ai = MATERIALS_PROJECTS.find((p) => p.trackType === 'ai-adoption')!;
    useStore.setState({ prismProjects: [ai], recordGateDecision: vi.fn() });
    render(<GateReviewForm projectId={ai.id} gateNumber={3} />);

    const numbers = within(screen.getByRole('region', { name: 'At Gate 3' }));
    expect(numbers.getByText('ECV (Gate 3)').nextSibling).toHaveTextContent(AI_ADOPTION_NO_ECV);
    expect(numbers.queryByText(PS_PRISM_LABEL)).not.toBeInTheDocument();
    expect(numbers.queryByText(PS_DISCLAIMER)).not.toBeInTheDocument();
  });
});

describe('GateReviewForm — assumptions due', () => {
  const assumption = (id: string, gate: number) => ({ id, text: `Assumption ${id}`, gate, createdAt: '2026-12-01T00:00:00.000Z' });
  const stored = () => useStore.getState().prismProjects[0]!;

  // At the business case, full process: this review is Gate 3.
  beforeEach(() =>
    useStore.setState({
      recordGateDecision,
      gateReviews: [],
      isGateReviewsHydrated: true,
      prismProjects: [{ ...makeProject({ gate: 2 }), id: 'p1', assumptions: [assumption('b', 3), assumption('a', 2), assumption('later', 4)] }],
    }),
  );
  afterEach(() => resetPrismProjectWriteQueueForTests());

  it('lists them by name, once, and settles each where it stands', async () => {
    const { container } = render(<GateReviewForm projectId="p1" gateNumber={3} />);
    const section = screen.getByRole('region', { name: '2 assumptions due by Gate 3, untested' });
    const texts = () => within(section).getAllByRole('listitem').map((item) => item.textContent);
    expect(texts()).toEqual(['Assumption aHeld upProved wrong', 'Assumption bHeld upProved wrong']);
    expect(screen.queryByText(/due by this gate untested/)).toBeNull();
    expect(await axe(container)).toHaveNoViolations();

    await userEvent.click(screen.getByRole('button', { name: 'Proved wrong: Assumption a' }));
    expect(stored().assumptions).toMatchObject([{ id: 'b' }, { id: 'a', result: { held: false } }, { id: 'later' }]);
    // The row stays, so a second click lands on nothing.
    expect(texts()).toEqual(['Assumption aProved wrong', 'Assumption bHeld upProved wrong']);
    expect(within(section).getAllByRole('listitem')[0]).toHaveFocus();
    expect(within(section).getByText('1 assumption due by Gate 3, untested')).toBeInTheDocument();
  });

  it('do not stand in the way of a Go', async () => {
    render(<GateReviewForm projectId="p1" gateNumber={3} />);
    await allMet();
    await userEvent.click(screen.getByRole('radio', { name: 'Go' }));
    fill(screen.getByLabelText(/Rationale/), 'Business case holds up under review.');
    fill(screen.getByLabelText(/Next gate date/), '2027-06-30');
    await userEvent.click(screen.getByRole('button', { name: 'Record Review' }));

    await waitFor(() => expect(useStore.getState().gateReviews).toHaveLength(1));
    expect(useStore.getState().gateReviews[0]).toMatchObject({
      decision: 'go',
      snapshot: { assumptions: [{ text: 'Assumption a' }, { text: 'Assumption b' }] },
    });
  });

  it('are not mentioned when none is due', () => {
    useStore.setState({ prismProjects: [{ ...makeProject({ gate: 2 }), id: 'p1', assumptions: [assumption('later', 4)] }] });
    render(<GateReviewForm projectId="p1" gateNumber={3} />);
    expect(screen.queryByRole('region', { name: /assumption/i })).toBeNull();
  });
});

describe('GateReviewForm — open high risks', () => {
  const risk = (id: string, likelihood: 'low' | 'medium' | 'high', impact: 'low' | 'medium' | 'high', status: 'open' | 'closed' = 'open') => ({
    id,
    title: `Risk ${id}`,
    category: 'technical' as const,
    likelihood,
    impact,
    status,
    createdAt: '2026-12-01T00:00:00.000Z',
  });

  it('lists the open risks in the High band, most severe first, above the decision', () => {
    const risks = [risk('medium', 'medium', 'medium'), risk('six', 'medium', 'high'), risk('nine', 'high', 'high'), risk('closed', 'high', 'high', 'closed')];
    useStore.setState({ prismProjects: [{ ...makeProject({ gate: 3 }), id: 'p1', risks }], recordGateDecision: vi.fn() });
    render(<GateReviewForm projectId="p1" gateNumber={3} />);

    const section = screen.getByRole('region', { name: '2 open high risks' });
    expect(within(section).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Risk nine', 'Risk six']);
  });

  it('shows nothing when no open risk is High', () => {
    useStore.setState({ prismProjects: [{ ...makeProject({ gate: 3 }), id: 'p1', risks: [risk('closed', 'high', 'high', 'closed')] }], recordGateDecision: vi.fn() });
    render(<GateReviewForm projectId="p1" gateNumber={3} />);

    expect(screen.queryByRole('region', { name: /open high risk/ })).not.toBeInTheDocument();
  });
});
