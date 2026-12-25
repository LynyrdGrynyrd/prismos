import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { CustomerQualification, PrismProject } from '@/modules/projects/model';
import { CustomerQualificationCard } from '../CustomerQualificationCard';
import { applyPatch, type Patch } from '@/shared/lib/patch';

const QUALIFICATIONS: CustomerQualification[] = [
  {
    id: 'cq-1',
    customer: 'Pouch Converter',
    stage: 'plant-trial',
    trials: [
      { id: 'lt-1', date: '2026-03-03', grade: 'FG-210', result: 'fail', note: 'Odor above spec' },
      { id: 'lt-2', date: '2026-05-12', grade: 'FG-218', result: 'pass' },
    ],
  },
  { id: 'cq-2', customer: 'Brand Owner', stage: 'sample-request', trials: [] },
];

function project(customerQualifications?: CustomerQualification[]): PrismProject {
  return applyPatch({ ...makeProject({ gate: 3 }), id: 'proj-1' }, { customerQualifications });
}

const update = () => useStore.getState().updatePrismProject as ReturnType<typeof vi.fn>;
const lastPatch = () => update().mock.calls.at(-1)![1] as Pick<PrismProject, 'customerQualifications'>;

describe('CustomerQualificationCard', () => {
  beforeEach(() => {
    useStore.setState({ prismProjects: [project(QUALIFICATIONS)], updatePrismProject: vi.fn() });
  });

  it('shows each customer at its stage, with trials newest first', () => {
    render(<CustomerQualificationCard projectId="proj-1" />);

    const steps = screen.getByRole('list', { name: 'Pouch Converter qualification stage' });
    expect(within(steps).getByRole('button', { current: 'step' })).toHaveTextContent('Plant Trial');

    const rows = within(screen.getByRole('table', { name: 'Pouch Converter trials' })).getAllByRole('row');
    expect(rows[1]).toHaveTextContent(/May 12, 2026.*FG-218.*Pass/);
    expect(rows[2]).toHaveTextContent(/Mar 3, 2026.*FG-210.*Fail.*Odor above spec/);
    // A trial with no note shows — in its Note cell, not a blank.
    expect(within(rows[1]!).getAllByRole('cell')[3]).toHaveTextContent(/^—$/);
    expect(screen.queryByRole('table', { name: 'Brand Owner trials' })).not.toBeInTheDocument();
  });

  it('shows trial dates on their calendar day west of UTC', () => {
    vi.stubEnv('TZ', 'America/New_York');
    try {
      render(<CustomerQualificationCard projectId="proj-1" />);
      expect(screen.getByText('Mar 3, 2026')).toBeInTheDocument();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('says so when no customer is in qualification', () => {
    useStore.setState({ prismProjects: [project()] });
    render(<CustomerQualificationCard projectId="proj-1" />);
    expect(screen.getByText('No customers')).toBeInTheDocument();
  });

  it('adds a customer at sample request', async () => {
    const user = userEvent.setup();
    render(<CustomerQualificationCard projectId="proj-1" />);

    await user.click(screen.getByRole('button', { name: 'Add customer' }));
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByText('Enter a customer')).toBeInTheDocument();
    expect(update()).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Customer'), '  Film Extruder  ');
    await user.click(screen.getByRole('button', { name: 'Add' }));

    const added = lastPatch().customerQualifications!.at(-1)!;
    expect(lastPatch().customerQualifications).toHaveLength(3);
    expect(added).toMatchObject({
      customer: 'Film Extruder',
      stage: 'sample-request',
      trials: [],
      stageHistory: [{ stage: 'sample-request', at: expect.any(String), skipped: false }],
    });
    expect(added.id).toEqual(expect.any(String));
  });

  it('moves a customer to the stage clicked', async () => {
    const user = userEvent.setup();
    render(<CustomerQualificationCard projectId="proj-1" />);

    const steps = screen.getByRole('list', { name: 'Brand Owner qualification stage' });
    await user.click(within(steps).getByRole('button', { name: 'Lab Trial' }));

    expect(lastPatch().customerQualifications).toEqual([
      QUALIFICATIONS[0],
      {
        ...QUALIFICATIONS[1],
        stage: 'lab-trial',
        stageHistory: [
          { stage: 'sample-request', skipped: false },
          { stage: 'lab-trial', at: expect.any(String), skipped: false },
        ],
      },
    ]);
  });

  it('asks before a jump, names the steps it skips, and records them as skipped', async () => {
    const user = userEvent.setup();
    render(<CustomerQualificationCard projectId="proj-1" />);
    const steps = screen.getByRole('list', { name: 'Brand Owner qualification stage' });

    await user.click(within(steps).getByRole('button', { name: 'Spec Approval' }));
    let dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByRole('heading', { name: 'Skip Lab Trial and Plant Trial?' })).toBeInTheDocument();
    expect(await axe(dialog)).toHaveNoViolations();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(update()).not.toHaveBeenCalled();

    await user.click(within(steps).getByRole('button', { name: 'Spec Approval' }));
    dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Skip and move' }));

    const moved = lastPatch().customerQualifications![1]!;
    expect(moved.stage).toBe('spec-approval');
    expect(moved.stageHistory?.filter((step) => step.skipped).map((step) => step.stage)).toEqual(['lab-trial', 'plant-trial']);
  });

  it('shows a skipped step with its own icon and text, and no check mark', async () => {
    const jumped: CustomerQualification = {
      id: 'cq-3',
      customer: 'Film Extruder',
      stage: 'spec-approval',
      trials: [],
      stageHistory: [
        { stage: 'sample-request', at: '2026-06-01T09:00:00.000Z', skipped: false },
        { stage: 'lab-trial', at: '2026-07-01T09:00:00.000Z', skipped: true },
        { stage: 'plant-trial', at: '2026-07-01T09:00:00.000Z', skipped: true },
        { stage: 'spec-approval', at: '2026-07-01T09:00:00.000Z', skipped: false },
      ],
    };
    useStore.setState({ prismProjects: [project([jumped])] });
    const { container } = render(<CustomerQualificationCard projectId="proj-1" />);
    const steps = screen.getByRole('list', { name: 'Film Extruder qualification stage' });

    const lab = within(steps).getByRole('button', { name: 'Lab Trial (skipped)' });
    expect(lab.querySelector('.lucide-check')).toBeNull();
    expect(lab.querySelector('.lucide-skip-forward')).not.toBeNull();
    expect(within(steps).getByRole('button', { name: 'Sample Request (reached)' }).querySelector('.lucide-check')).not.toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('logs a trial for one customer', async () => {
    const user = userEvent.setup();
    render(<CustomerQualificationCard projectId="proj-1" />);

    await user.click(screen.getByRole('button', { name: 'Log trial for Brand Owner' }));
    const form = screen.getByRole('form', { name: 'Log trial for Brand Owner' });
    await user.click(within(form).getByRole('button', { name: 'Log trial' }));
    expect(await within(form).findByText('Enter a date')).toBeInTheDocument();
    expect(within(form).getByText('Enter the grade')).toBeInTheDocument();
    expect(update()).not.toHaveBeenCalled();

    fireEvent.change(within(form).getByLabelText('Date'), { target: { value: '0026-06-01' } });
    expect(await within(form).findByText('Enter a year from 2000 to 2099')).toBeInTheDocument();
    fireEvent.change(within(form).getByLabelText('Date'), { target: { value: '2026-06-01' } });
    await user.type(within(form).getByLabelText('Grade'), 'FG-220');
    await user.click(within(form).getByRole('button', { name: 'Pass' }));
    await user.click(within(form).getByRole('button', { name: 'Log trial' }));

    const trials = lastPatch().customerQualifications![1]!.trials;
    expect(trials).toEqual([{ id: expect.any(String), date: '2026-06-01', grade: 'FG-220', result: 'pass' }]);
    expect(lastPatch().customerQualifications![0]).toEqual(QUALIFICATIONS[0]);
  });

  it('removes a trial', async () => {
    const user = userEvent.setup();
    render(<CustomerQualificationCard projectId="proj-1" />);

    await user.click(screen.getByRole('button', { name: 'Remove FG-210 trial of Mar 3, 2026' }));
    expect(update()).not.toHaveBeenCalled();
    const remove = within(screen.getByRole('alertdialog', { name: 'Remove the FG-210 trial of Mar 3, 2026?' })).getByRole('button', { name: 'Remove' });
    // A delete confirms in the destructive style, as every other delete does.
    expect(remove).toHaveClass('bg-destructive');
    await user.click(remove);
    expect(lastPatch().customerQualifications![0]!.trials.map((t) => t.id)).toEqual(['lt-2']);
  });

  describe('stage state and confirms', () => {
    it('names each reached stage as reached, for a screen reader too', () => {
      render(<CustomerQualificationCard projectId="proj-1" />);
      const steps = screen.getByRole('list', { name: 'Pouch Converter qualification stage' });
      expect(within(steps).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
        'Sample Request (reached)',
        'Lab Trial (reached)',
        'Plant Trial',
        'Spec Approval',
        'First Order',
      ]);
      expect(within(steps).getByRole('button', { current: 'step' })).toHaveAccessibleName('Plant Trial');
    });

    it('asks before moving a customer back, and moves only on confirm', async () => {
      const user = userEvent.setup();
      render(<CustomerQualificationCard projectId="proj-1" />);
      const steps = screen.getByRole('list', { name: 'Pouch Converter qualification stage' });

      await user.click(within(steps).getByRole('button', { name: 'Lab Trial (reached)' }));
      let dialog = await screen.findByRole('alertdialog', { name: 'Move Pouch Converter back to Lab Trial?' });
      expect(dialog).toHaveTextContent('Pouch Converter moves from Plant Trial back to Lab Trial.');
      await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      expect(update()).not.toHaveBeenCalled();

      await user.click(within(steps).getByRole('button', { name: 'Lab Trial (reached)' }));
      dialog = await screen.findByRole('alertdialog');
      await user.click(within(dialog).getByRole('button', { name: 'Move back' }));
      expect(lastPatch().customerQualifications![0]!.stage).toBe('lab-trial');
    });

    it('asks before removing a trial, and keeps it on Cancel', async () => {
      const user = userEvent.setup();
      render(<CustomerQualificationCard projectId="proj-1" />);
      const trash = screen.getByRole('button', { name: 'Remove FG-218 trial of May 12, 2026' });

      await user.click(trash);
      await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }));
      expect(update()).not.toHaveBeenCalled();
      await waitFor(() => expect(trash).toHaveFocus());
    });
  });

  it('removes a customer and its trials after confirming', async () => {
    const user = userEvent.setup();
    render(<CustomerQualificationCard projectId="proj-1" />);

    await user.click(screen.getByRole('button', { name: 'Remove Pouch Converter' }));
    expect(update()).not.toHaveBeenCalled();
    const remove = within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Remove' });
    expect(remove).toHaveClass('bg-destructive');
    await user.click(remove);

    expect(lastPatch().customerQualifications).toEqual([QUALIFICATIONS[1]]);
  });

  it('titles the card one level under the page heading, and each customer one under that', () => {
    render(<CustomerQualificationCard projectId="proj-1" />);
    expect(screen.getByRole('heading', { level: 2, name: 'Customer Qualification' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Pouch Converter', 'Brand Owner']);
  });

  it('has no axe violations', async () => {
    const { container } = render(<CustomerQualificationCard projectId="proj-1" />);
    expect(await axe(container)).toHaveNoViolations();
  });

  describe('focus after an action', () => {
    // Saves land in the store, so the card re-renders as it does on the page.
    beforeEach(() => {
      useStore.setState({
        updatePrismProject: vi.fn((id: string, patch: Patch<PrismProject>) =>
          useStore.setState((state) => ({
            prismProjects: state.prismProjects.map((p) => (p.id === id ? applyPatch({ ...p }, patch) : p)),
          })),
        ),
      });
    });

    it('opens the trial form on its first field, and Cancel returns to Log trial', async () => {
      const user = userEvent.setup();
      render(<CustomerQualificationCard projectId="proj-1" />);

      await user.click(screen.getByRole('button', { name: 'Log trial for Brand Owner' }));
      const form = screen.getByRole('form', { name: 'Log trial for Brand Owner' });
      expect(within(form).getByLabelText('Date')).toHaveFocus();

      await user.click(within(form).getByRole('button', { name: 'Cancel' }));
      expect(screen.getByRole('button', { name: 'Log trial for Brand Owner' })).toHaveFocus();
    });

    it('returns to Add customer when the add form closes', async () => {
      const user = userEvent.setup();
      render(<CustomerQualificationCard projectId="proj-1" />);

      await user.click(screen.getByRole('button', { name: 'Add customer' }));
      await user.click(within(screen.getByRole('form', { name: 'Add customer' })).getByRole('button', { name: 'Cancel' }));
      expect(screen.getByRole('button', { name: 'Add customer' })).toHaveFocus();

      await user.click(screen.getByRole('button', { name: 'Add customer' }));
      await user.type(screen.getByRole('textbox', { name: 'Customer' }), 'Tray Maker{Enter}');
      expect(screen.getByRole('button', { name: 'Add customer' })).toHaveFocus();
    });

    it('focuses Log trial once a trial is removed', async () => {
      const user = userEvent.setup();
      render(<CustomerQualificationCard projectId="proj-1" />);

      await user.click(screen.getByRole('button', { name: 'Remove FG-210 trial of Mar 3, 2026' }));
      await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove' }));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Log trial for Pouch Converter' })).toHaveFocus());
    });

    it('returns focus to the stage when the skip dialog closes', async () => {
      const user = userEvent.setup();
      render(<CustomerQualificationCard projectId="proj-1" />);
      const steps = screen.getByRole('list', { name: 'Brand Owner qualification stage' });

      await user.click(within(steps).getByRole('button', { name: 'Spec Approval' }));
      await screen.findByRole('alertdialog');
      await user.keyboard('{Escape}');
      await waitFor(() => expect(within(steps).getByRole('button', { name: 'Spec Approval' })).toHaveFocus());
    });
  });

  it('shows a role without edit:projects the customers and stages, with no way to change them', () => {
    useStore.setState({ viewerRole: 'evaluator' });
    onTestFinished(() => useStore.setState({ viewerRole: null }));
    render(<CustomerQualificationCard projectId="proj-1" />);
    expect(screen.getByRole('heading', { name: 'Pouch Converter' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add customer|Log trial|Remove/ })).toBeNull();
    const stages = within(screen.getByRole('list', { name: 'Pouch Converter qualification stage' })).getAllByRole('button');
    for (const stage of stages) expect(stage).toBeDisabled();
  });
});
