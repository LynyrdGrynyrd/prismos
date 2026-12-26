import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { makeProject as makeCanvasProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject } from '@/modules/projects/model';
import { resetPrismProjectWriteQueueForTests } from '@/modules/projects/state';
import { GateReviewsSection } from '../GateReviewsSection';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const { recordGateDecision, deleteGateReview } = useStore.getState();

function show(project: PrismProject, disabled = false) {
  useStore.setState({ prismProjects: [project], gateReviews: [], isGateReviewsHydrated: true, loadGateReviews: vi.fn() });
  return render(<GateReviewsSection projectId={project.id} gateNumber={project.gateNumber} disabled={disabled} />);
}

const newReview = () => screen.queryByRole('button', { name: 'New Review' });

describe('GateReviewsSection', () => {
  beforeEach(() => {
    localStorage.clear();
    useStore.setState({ prismProjects: [], gateReviews: [] });
  });

  it('offers no New Review to a role that may not record a decision', () => {
    useStore.setState({ viewerRole: 'evaluator' });
    onTestFinished(() => useStore.setState({ viewerRole: null }));
    show(makeProject({ stage: 'testing', gateNumber: 4 }));
    expect(newReview()).toBeNull();
  });

  it('offers a review of the gate that closes the stage', () => {
    show(makeProject({ stage: 'testing', gateNumber: 4 }));
    expect(newReview()).toBeEnabled();
  });

  it('disables New Review while the project form is in edit mode', async () => {
    const { container } = show(makeProject(), true);
    expect(newReview()).toBeDisabled();
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(['killed', 'completed'] as const)('hides New Review on a %s project', (status) => {
    show(makeProject({ status }));
    expect(newReview()).toBeNull();
  });

  it('checks the brief against the gate under review, not the one already passed', () => {
    // In business-case after Gate 2, with the brief filled only as far as Gate 2 asks.
    show(makeCanvasProject({ gate: 2, canvasCompleteness: 'partial' }));
    expect(screen.getByRole('status')).toHaveTextContent(/Brief incomplete/);
  });

  it('shows the brief badge on a lite project too', () => {
    // Lite, in its first stage after Gate 1: the gate under review is Gate 3.
    show(makeCanvasProject({ gate: 1, canvasCompleteness: 'empty', processVariant: 'lite' }));
    expect(screen.getByRole('status')).toHaveTextContent('Brief incomplete (2/5)');
  });

  it('shows a requested gate review with its date', async () => {
    const { container } = show(makeProject({ gateReviewRequestedAt: '2026-12-08' }));
    expect(screen.getByText('Review requested Dec 8, 2026')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('waits for the gate reviews before offering New Review, so the form sees open conditions', () => {
    useStore.setState({
      prismProjects: [makeProject()],
      gateReviews: [],
      isGateReviewsHydrated: false,
      loadGateReviews: vi.fn(() => new Promise<void>(() => undefined)),
    });
    render(<GateReviewsSection projectId="proj-1" gateNumber={3} />);
    expect(newReview()).toBeDisabled();
  });

  it('hides New Review where no gate closes the stage', () => {
    show(makeProject({ stage: 'launch', gateNumber: 5 }));
    expect(newReview()).toBeNull();
  });

  it('opens on its title, so a second Enter answers nothing', async () => {
    const user = userEvent.setup();
    show(makeProject());
    newReview()!.focus();
    await user.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog', { name: 'Gate 4 Review' });
    expect(within(dialog).getByRole('heading', { name: 'Gate 4 Review' })).toHaveFocus();
    await user.keyboard('{Enter}');
    for (const answer of within(within(dialog).getByRole('group', { name: 'Must meet' })).getAllByRole('radio')) {
      expect(answer).toHaveAttribute('aria-checked', 'false');
    }
  });

  it('takes the signatures after the meeting, when the printed page comes back signed', async () => {
    const user = userEvent.setup();
    const review = {
      id: 'g3', projectId: 'proj-1', gateNumber: 3, reviewDate: '2026-12-01', decision: 'go' as const, rationale: 'Ready for development now.',
      attendees: [{ id: 'a', name: 'Ana', role: 'Sponsor', signedOff: false }, { id: 'b', name: 'Ben', role: 'R&D', signedOff: false }],
      deliverables: [], mustMeet: [], shouldMeet: [], createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z',
    };
    const { rerender } = show(makeProject());
    act(() => useStore.setState({ gateReviews: [{ ...review, projectId: useStore.getState().prismProjects[0]!.id }] }));
    rerender(<GateReviewsSection projectId={useStore.getState().prismProjects[0]!.id} gateNumber={3} />);
    expect(screen.getByLabelText('0 of 2 attendees signed off')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Expand review details' }));
    await user.click(screen.getByRole('checkbox', { name: 'Ben sign-off' }));
    expect(screen.getByLabelText('1 of 2 attendees signed off')).toBeInTheDocument();
    expect(useStore.getState().gateReviews[0]!.attendees).toEqual([review.attendees[0], { ...review.attendees[1], signedOff: true, signedAt: expect.stringMatching(/^\d{4}-.*Z$/) }]);
    await user.click(screen.getByRole('checkbox', { name: 'Ben sign-off' }));
    expect(useStore.getState().gateReviews[0]!.attendees).toEqual(review.attendees);
  });

  describe('focus after a decision', () => {
    afterEach(() => resetPrismProjectWriteQueueForTests());
    const title = () => screen.getByRole('heading', { name: 'Gate Reviews' }).parentElement!;

    it('moves focus to the section title when a Kill takes New Review away, and back after Undo', async () => {
      const user = userEvent.setup();
      useStore.setState({ recordGateDecision, deleteGateReview });
      show(makeProject());

      await user.click(newReview()!);
      const dialog = await screen.findByRole('dialog');
      await user.click(within(dialog).getByRole('radio', { name: 'Kill' }));
      await user.click(within(dialog).getByRole('radio', { name: 'Market' }));
      fireEvent.change(within(dialog).getByLabelText(/Rationale/), { target: { value: 'No customer pull for this grade.' } });
      await user.click(within(dialog).getByRole('button', { name: 'Record Review' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(newReview()).toBeNull();
      await waitFor(() => expect(title()).toHaveFocus());

      await user.click(screen.getByRole('button', { name: 'Undo decision' }));
      await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Undo decision' }));
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
      await waitFor(() => expect(title()).toHaveFocus());
    });
  });

  describe('a draft is not lost by accident', () => {
    // Radix listens once the dialog has mounted, and dismisses on the click that follows.
    const clickOutside = async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
      fireEvent.pointerDown(document.body, { button: 0 });
      fireEvent.click(document.body);
      await new Promise((resolve) => setTimeout(resolve, 0));
    };
    it('stays open on a click outside, and asks before Escape or Cancel throws the draft away', async () => {
      const user = userEvent.setup();
      show(makeProject());
      await user.click(newReview()!);
      let dialog = await screen.findByRole('dialog');
      await user.click(within(dialog).getByRole('radio', { name: 'Hold' }));
      fireEvent.change(within(dialog).getByLabelText(/Rationale/), { target: { value: 'Wait for the second source.' } });

      await clickOutside();
      expect(screen.getByRole('dialog', { name: 'Gate 4 Review' })).toBeInTheDocument();

      await user.keyboard('{Escape}');
      const confirm = await screen.findByRole('alertdialog', { name: 'Close this gate review?' });
      await user.click(within(confirm).getByRole('button', { name: 'Keep editing' }));
      dialog = screen.getByRole('dialog', { name: 'Gate 4 Review' });
      expect(within(dialog).getByLabelText(/Rationale/)).toHaveValue('Wait for the second source.');
      expect(within(dialog).getByRole('radio', { name: 'Hold' })).toHaveAttribute('aria-checked', 'true');

      await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Discard' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });

    it('keeps the draft for the next time, until it is recorded or discarded', async () => {
      const user = userEvent.setup();
      const { unmount } = show(makeProject());
      await user.click(newReview()!);
      fireEvent.change(within(await screen.findByRole('dialog')).getByLabelText(/Rationale/), { target: { value: 'Wait for the second source.' } });
      await user.keyboard('{Escape}');
      await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Keep draft' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

      // As after a reload.
      unmount();
      show(makeProject());
      expect(newReview()).toBeNull();
      await user.click(screen.getByRole('button', { name: 'Continue Review' }));
      expect(within(await screen.findByRole('dialog')).getByLabelText(/Rationale/)).toHaveValue('Wait for the second source.');

      await user.keyboard('{Escape}');
      await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Discard' }));
      await waitFor(() => expect(newReview()).toBeInTheDocument());
      expect(localStorage.getItem('prismos-gate-drafts')).toBe('{}');
    });

    it('asks when only a deliverable was ticked', async () => {
      const user = userEvent.setup();
      show(makeProject());
      await user.click(newReview()!);
      const dialog = await screen.findByRole('dialog');
      await user.click(within(dialog).getAllByRole('checkbox')[0]!);

      await user.keyboard('{Escape}');
      expect(await screen.findByRole('alertdialog', { name: 'Close this gate review?' })).toBeInTheDocument();
    });

    it('asks when only an attendee or a deliverable is half-typed', async () => {
      const user = userEvent.setup();
      show(makeProject());
      for (const field of [/^Name$/, /Custom deliverable label/]) {
        await user.click(newReview()!);
        const dialog = await screen.findByRole('dialog');
        await user.type(within(dialog).getByLabelText(field), 'A');
        await user.keyboard('{Escape}');
        const confirm = await screen.findByRole('alertdialog', { name: 'Close this gate review?' });
        await user.click(within(confirm).getByRole('button', { name: 'Discard' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      }
    });

    it('closes at once when an entry was undone', async () => {
      const user = userEvent.setup();
      show(makeProject());
      await user.click(newReview()!);
      const dialog = await screen.findByRole('dialog');
      await user.type(within(dialog).getByLabelText(/Rationale/), 'x');
      await user.clear(within(dialog).getByLabelText(/Rationale/));

      await user.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });

    it('closes at once, and on a click outside, when nothing was entered', async () => {
      const user = userEvent.setup();
      show(makeProject());
      await user.click(newReview()!);
      await screen.findByRole('dialog');
      await clickOutside();
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });
  });
});
