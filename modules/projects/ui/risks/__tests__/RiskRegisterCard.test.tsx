import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject, ProjectRisk } from '@/modules/projects/model';
import { applyPatch } from '@/shared/lib/patch';
import { RiskRegisterCard } from '../RiskRegisterCard';

const CREATED = '2026-12-01T00:00:00.000Z';

const RISKS: ProjectRisk[] = [
  { id: 'low', title: 'Label supplier changes artwork', category: 'supply', likelihood: 'low', impact: 'low', status: 'open', createdAt: CREATED },
  {
    id: 'high',
    title: 'Haze above spec at line speed',
    category: 'technical',
    likelihood: 'medium',
    impact: 'high',
    owner: 'Process lead',
    mitigation: 'Run a nucleator ladder',
    reviewDate: '2026-12-10',
    status: 'open',
    createdAt: CREATED,
  },
  { id: 'closed', title: 'Pilot line unavailable', category: 'schedule', likelihood: 'high', impact: 'high', status: 'closed', createdAt: CREATED },
];

function project(risks?: ProjectRisk[]): PrismProject {
  return applyPatch({ ...makeProject({ gate: 3 }), id: 'proj-1' }, { risks });
}

const update = () => useStore.getState().updatePrismProject as ReturnType<typeof vi.fn>;
const savedRisks = () => (update().mock.calls.at(-1)![1] as Pick<PrismProject, 'risks'>).risks;

describe('RiskRegisterCard', () => {
  // Radix Select calls these, and jsdom lacks them.
  beforeAll(() => {
    Element.prototype.hasPointerCapture = () => false;
    Element.prototype.releasePointerCapture = () => undefined;
    Element.prototype.scrollIntoView = () => undefined;
  });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-16T12:00:00'));
    useStore.setState({ prismProjects: [project(RISKS)], updatePrismProject: vi.fn(), viewerRole: null });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('lists the open risks most severe first, then the closed ones', () => {
    render(<RiskRegisterCard projectId="proj-1" />);

    const items = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent(/^High.*Haze above spec at line speed/);
    expect(items[0]).toHaveTextContent('Technical · Likelihood Medium · Impact High · Owner Process lead');
    expect(items[0]).toHaveTextContent('Mitigation: Run a nucleator ladder');
    expect(items[1]).toHaveTextContent(/^Low.*Label supplier changes artwork/);
    expect(items[2]).toHaveTextContent(/^Closed.*Pilot line unavailable/);
  });

  it('says which risk an agent added, and an edit of it still says so', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    useStore.setState({ prismProjects: [project([{ ...RISKS[0]!, agent: 'Claude' }])] });
    render(<RiskRegisterCard projectId="proj-1" />);
    expect(screen.getByRole('listitem')).toHaveTextContent('Impact Low · Added through Claude');

    await user.click(screen.getByRole('button', { name: `Edit ${RISKS[0]!.title}` }));
    await user.type(screen.getByRole('textbox', { name: 'Owner' }), 'Sam');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(savedRisks()).toEqual([{ ...RISKS[0]!, agent: 'Claude', owner: 'Sam' }]));
  });

  it('marks a review date that has come as due', () => {
    render(<RiskRegisterCard projectId="proj-1" />);
    expect(screen.getByText('Review due Dec 10, 2026')).toBeInTheDocument();
  });

  it('counts a review for today as due, and one for tomorrow as not', () => {
    const [risk] = RISKS;
    useStore.setState({ prismProjects: [project([{ ...risk!, id: 'today', reviewDate: '2026-12-16' }, { ...risk!, id: 'tomorrow', reviewDate: '2026-12-17' }])] });
    render(<RiskRegisterCard projectId="proj-1" />);
    expect(screen.getByText('Review due Dec 16, 2026').querySelector('svg')).not.toBeNull();
    expect(screen.getByText('Review Dec 17, 2026')).toBeInTheDocument();
  });

  it('says so when the register is empty', () => {
    useStore.setState({ prismProjects: [project()] });
    render(<RiskRegisterCard projectId="proj-1" />);
    expect(screen.getByText('None recorded')).toBeInTheDocument();
  });

  it('asks for the risk, its category, likelihood and impact before it adds one', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<RiskRegisterCard projectId="proj-1" />);

    await user.click(screen.getByRole('button', { name: 'Add risk' }));
    const form = screen.getByRole('form', { name: 'Add risk' });
    await user.click(within(form).getByRole('button', { name: 'Add risk' }));

    for (const message of ['Enter the risk', 'Pick a category', 'Pick a likelihood', 'Pick an impact']) {
      expect(await within(form).findByText(message)).toBeInTheDocument();
    }
    expect(update()).not.toHaveBeenCalled();
  });

  it('names a missed pick on its group and focuses the first field the submit missed', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<RiskRegisterCard projectId="proj-1" />);

    await user.click(screen.getByRole('button', { name: 'Add risk' }));
    const form = screen.getByRole('form', { name: 'Add risk' });
    await user.type(within(form).getByRole('textbox', { name: 'Risk' }), 'Resin price spike');
    await user.click(within(form).getByRole('combobox', { name: 'Category' }));
    await user.click(screen.getByRole('option', { name: 'Financial' }));
    await user.click(within(form).getByRole('button', { name: 'Add risk' }));

    const likelihood = within(form).getByRole('group', { name: 'Likelihood' });
    await waitFor(() => expect(likelihood).toHaveAccessibleDescription('Pick a likelihood'));
    expect(within(form).getByRole('group', { name: 'Impact' })).toHaveAccessibleDescription('Pick an impact');
    expect(within(likelihood).getByRole('button', { name: 'Low' })).toHaveFocus();
  });

  it('adds an open risk, leaving out the fields left empty', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<RiskRegisterCard projectId="proj-1" />);

    await user.click(screen.getByRole('button', { name: 'Add risk' }));
    const form = screen.getByRole('form', { name: 'Add risk' });
    await user.type(within(form).getByRole('textbox', { name: 'Risk' }), 'Resin price spike');
    await user.click(within(form).getByRole('combobox', { name: 'Category' }));
    await user.click(screen.getByRole('option', { name: 'Financial' }));
    await user.click(within(within(form).getByRole('group', { name: 'Likelihood' })).getByRole('button', { name: 'High' }));
    await user.click(within(within(form).getByRole('group', { name: 'Impact' })).getByRole('button', { name: 'Medium' }));
    fireEvent.change(within(form).getByLabelText('Review date'), { target: { value: '0027-01-15' } });
    await user.click(within(form).getByRole('button', { name: 'Add risk' }));
    expect(await within(form).findByText('Enter a year from 2000 to 2099')).toBeInTheDocument();
    fireEvent.change(within(form).getByLabelText('Review date'), { target: { value: '' } });
    await user.click(within(form).getByRole('button', { name: 'Add risk' }));

    await waitFor(() => expect(update()).toHaveBeenCalled());
    const added = savedRisks()!.at(-1)!;
    expect(added).toEqual({
      id: expect.any(String),
      title: 'Resin price spike',
      category: 'financial',
      likelihood: 'high',
      impact: 'medium',
      status: 'open',
      createdAt: expect.any(String),
    });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add risk' })).toHaveFocus());
  });

  it('edits a risk and drops a field cleared in the edit', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<RiskRegisterCard projectId="proj-1" />);

    await user.click(screen.getByRole('button', { name: 'Edit Haze above spec at line speed' }));
    const form = screen.getByRole('form', { name: 'Edit Haze above spec at line speed' });
    await user.clear(within(form).getByRole('textbox', { name: 'Owner' }));
    await user.click(within(within(form).getByRole('group', { name: 'Likelihood' })).getByRole('button', { name: 'Low' }));
    await user.click(within(form).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(update()).toHaveBeenCalled());
    const edited = savedRisks()!.find((risk) => risk.id === 'high')!;
    expect(edited.likelihood).toBe('low');
    expect('owner' in edited).toBe(false);
    expect(edited).toMatchObject({ status: 'open', createdAt: CREATED, mitigation: 'Run a nucleator ladder' });
  });

  it('leaves a closed risk closed when it is edited', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<RiskRegisterCard projectId="proj-1" />);
    await user.click(screen.getByRole('button', { name: 'Edit Pilot line unavailable' }));
    await user.type(within(screen.getByRole('form', { name: 'Edit Pilot line unavailable' })).getByRole('textbox', { name: 'Owner' }), 'Lena');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(savedRisks()!.find((risk) => risk.id === 'closed')).toMatchObject({ owner: 'Lena', status: 'closed' }));
  });

  it('closes an open risk and reopens a closed one', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<RiskRegisterCard projectId="proj-1" />);

    await user.click(screen.getByRole('button', { name: 'Close Haze above spec at line speed' }));
    expect(savedRisks()!.find((risk) => risk.id === 'high')!.status).toBe('closed');

    await user.click(screen.getByRole('button', { name: 'Reopen Pilot line unavailable' }));
    expect(savedRisks()!.find((risk) => risk.id === 'closed')!.status).toBe('open');
  });

  it('asks before it removes a risk', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<RiskRegisterCard projectId="proj-1" />);

    await user.click(screen.getByRole('button', { name: 'Remove Label supplier changes artwork' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Remove Label supplier changes artwork?' });
    expect(update()).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Remove' }));

    expect(savedRisks()!.map((risk) => risk.id)).toEqual(['high', 'closed']);
  });

  it('returns focus to Add risk after a remove, or to the open add form', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<RiskRegisterCard projectId="proj-1" />);

    await user.click(screen.getByRole('button', { name: 'Remove Label supplier changes artwork' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add risk' })).toHaveFocus());

    await user.click(screen.getByRole('button', { name: 'Add risk' }));
    await user.click(screen.getByRole('button', { name: 'Remove Label supplier changes artwork' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(within(screen.getByRole('form', { name: 'Add risk' })).getByRole('textbox', { name: 'Risk' })).toHaveFocus());
  });

  it('shows the register without edit controls to a viewer who cannot edit', () => {
    useStore.setState({ viewerRole: 'viewer' });
    render(<RiskRegisterCard projectId="proj-1" />);

    expect(screen.getByText('Haze above spec at line speed')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    vi.useRealTimers();
    const { container } = render(<RiskRegisterCard projectId="proj-1" />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
