import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { PrismProject, ProjectRisk } from '@/modules/projects/model';
import { FinancialsForm } from '../FinancialsForm';

const risk = (title: string, change: Partial<ProjectRisk> = {}): ProjectRisk => ({
  id: title, title, category: 'market', likelihood: 'high', impact: 'high', status: 'open', createdAt: '2026-12-01T00:00:00.000Z', ...change,
});

/** Opens the dialog from the form, on Cooper's Robo-Picker at Gate 3. */
async function open(overrides: Partial<PrismProject> = {}) {
  const user = userEvent.setup();
  const onUpdateStored = vi.fn().mockResolvedValue(true);
  render(<FinancialsForm project={makeProject(overrides)} gate={3} onUpdate={vi.fn()} onUpdateStored={onUpdateStored} onEditCashFlows={vi.fn()} />);
  await user.click(screen.getByRole('button', { name: 'Group estimate' }));
  await screen.findByRole('dialog', { name: 'Group Estimate' });
  return { user, onUpdateStored };
}

async function answer(user: UserEvent, name: string, estimate: string) {
  await user.clear(screen.getByLabelText('Name'));
  await user.type(screen.getByLabelText('Name'), name);
  await user.type(screen.getByLabelText('Estimate (%)'), `${estimate}{Enter}`);
}

const SIX: [string, string][] = [['Finn', '60'], ['Ana', '35'], ['Dov', '50'], ['Ben', '40'], ['Eva', '50'], ['Chi', '45']];
async function answerAll(user: UserEvent) {
  for (const [name, estimate] of SIX) await answer(user, name, estimate);
}
const showButton = () => screen.getByRole('button', { name: 'Show estimates' });

describe('GroupEstimateDialog', () => {
  beforeEach(() => useStore.setState({ viewer: null, postLaunchReviews: [] }));

  it('asks for Pc given that the project works, so that nobody gives the overall chance', async () => {
    const { user } = await open();
    expect(screen.getByText(/^If it works technically, what is the chance/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Pv' }));
    expect(screen.getByText(/^If development succeeds, what is the chance/)).toBeInTheDocument();
  });

  it('keeps an estimate off the page until all of them show', async () => {
    const { user } = await open();
    await answer(user, 'Ana', '37');
    await answer(user, 'Ben', '43');

    const page = () => document.body.innerHTML + [...document.querySelectorAll('input')].map((input) => input.value).join(' ');
    expect(page()).not.toMatch(/37|43/);
    // Nor when someone asks for theirs again.
    await user.click(screen.getByRole('button', { name: "Change Ana's estimate" }));
    expect(screen.getByLabelText('Name')).toHaveValue('Ana');
    expect(screen.getByLabelText('Estimate (%)')).toHaveFocus();
    expect(page()).not.toMatch(/37|43/);
    await user.type(screen.getByLabelText('Estimate (%)'), '39{Enter}');

    await user.click(showButton());
    expect(within(screen.getByRole('list', { name: 'Estimates, low to high' })).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['39%', '43%']);
    expect(screen.getByText('Round 1 · 2 people')).toHaveFocus();
  });

  it('needs two people', async () => {
    const { user } = await open();
    expect(showButton()).toBeDisabled();
    await answer(user, 'Ana', '35');
    expect(showButton()).toBeDisabled();
    await answer(user, 'Ben', '45');
    expect(showButton()).toBeEnabled();
  });

  it('counts the answer still in the form when the estimates are shown', async () => {
    const { user } = await open();
    await answer(user, 'Ana', '35');
    await answer(user, 'Ben', '45');
    await user.type(screen.getByLabelText('Name'), 'Chi');
    await user.click(showButton());
    expect(screen.getByLabelText('Estimate (%)')).toHaveAccessibleDescription('Enter a whole percent from 0 to 100');
    await user.type(screen.getByLabelText('Estimate (%)'), '70');
    await user.click(showButton());
    expect(screen.getByText('Round 1 · 3 people')).toBeInTheDocument();
  });

  it.each(['0.4', '101', '-5', 'half', ''])('refuses "%s" for an estimate', async (typed) => {
    const { user } = await open();
    await user.type(screen.getByLabelText('Name'), 'Ana');
    if (typed) await user.type(screen.getByLabelText('Estimate (%)'), typed);
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getByLabelText('Estimate (%)')).toHaveAccessibleDescription('Enter a whole percent from 0 to 100');
    expect(screen.queryByRole('list', { name: 'People' })).toBeNull();
  });

  it('takes one answer from each person', async () => {
    const { user } = await open();
    await answer(user, 'Ana', '35');
    await answer(user, 'ana', '45');
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('ana is already in');
    expect(within(screen.getByRole('list', { name: 'People' })).getAllByRole('listitem')).toHaveLength(1);
  });

  it('shows what the average does to the ECV, and how far the range would move it', async () => {
    const { user } = await open({ risks: [risk('The champion left'), risk('Gone', { status: 'closed' })] });
    await answerAll(user);
    await user.click(showButton());

    expect(screen.getByText('46.7%', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByText('60.0% → 46.7%')).toBeInTheDocument();
    expect(screen.getByText('$1.1M → $581K')).toBeInTheDocument();
    expect(screen.getByText('From $113K at 35% to $1.1M at 60%')).toBeInTheDocument();
    // The outside view belongs to Pc, and the open risks are named.
    expect(screen.getByRole('table', { name: 'Launched products that succeeded' })).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Open risks' })).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['HighThe champion left']);
  });

  it('leaves the launched rates out for another probability, and says why there is no ECV', async () => {
    const { user } = await open({ financials: { ...makeProject().financials, cashFlows: [], ecv: null } });
    await user.click(screen.getByRole('button', { name: 'Pd' }));
    await answer(user, 'Ana', '35');
    // The answers belong to this question.
    expect(screen.getByRole('button', { name: 'Pc' })).toBeDisabled();
    await answer(user, 'Ben', '45');
    await user.click(showButton());
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText('Needs a cash flow')).toBeInTheDocument();
  });

  it('puts the average, the time and the record in the project in one call, low to high and without names on the numbers', async () => {
    useStore.setState({ viewer: { id: 'u1', name: 'Dana' } });
    const { user, onUpdateStored } = await open();
    await answerAll(user);
    await user.click(showButton());
    await user.click(screen.getByRole('button', { name: 'Use 46.7%' }));

    expect(onUpdateStored).toHaveBeenCalledOnce();
    const [patch] = onUpdateStored.mock.lastCall as [{ probabilitiesSetAt: string }];
    expect(patch).toEqual({
      probabilityCommercialSuccess: 0.467,
      probabilitiesSetAt: expect.any(String),
      groupEstimates: [{
        id: expect.any(String),
        probability: 'pc',
        people: ['Finn', 'Ana', 'Dov', 'Ben', 'Eva', 'Chi'],
        rounds: [[0.35, 0.4, 0.45, 0.5, 0.5, 0.6]],
        before: 0.6,
        usedAt: patch.probabilitiesSetAt,
        usedBy: 'Dana',
      }],
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Group estimate' })).toHaveFocus());
  });

  it('asks everyone again in the next round, whose average replaces the last, three times at most', async () => {
    const { user, onUpdateStored } = await open();
    await answer(user, 'Ana', '20');
    await answer(user, 'Ben', '80');
    await answer(user, 'Chi', '50');
    await user.click(showButton());
    await user.click(screen.getByRole('button', { name: 'Round 2' }));

    expect(screen.getByText('Round 2')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Answer for Ana' })).toHaveFocus());
    // Typed in another case, she is still one person.
    await answer(user, 'ana', '40');
    expect(showButton()).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Answer for Ben' }));
    await user.type(screen.getByLabelText('Estimate (%)'), '50{Enter}');
    expect(showButton()).toBeDisabled();
    // Someone who had to leave does not hold the others up.
    await user.click(screen.getByRole('button', { name: 'Remove Chi' }));
    await user.click(showButton());
    expect(screen.getByRole('button', { name: 'Use 45.0%' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Round 3' }));
    await answer(user, 'Ana', '40');
    await answer(user, 'Ben', '41');
    await user.click(showButton());
    expect(screen.queryByRole('button', { name: /^Round/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Use 40.5%' }));
    expect(onUpdateStored).toHaveBeenCalledWith(expect.objectContaining({
      probabilityCommercialSuccess: 0.405,
      groupEstimates: [expect.objectContaining({ people: ['Ana', 'Ben', 'Chi'], rounds: [[0.2, 0.5, 0.8], [0.4, 0.5], [0.4, 0.41]] })],
    }));
  });

  it('takes the next name from someone who types on at once, also where a frame takes long', async () => {
    vi.stubGlobal('requestAnimationFrame', (draw: FrameRequestCallback) => setTimeout(() => draw(0), 100));
    const { user } = await open();
    await user.keyboard('Ana{Tab}20{Enter}Ben{Tab}80{Enter}');
    vi.unstubAllGlobals();
    expect(within(screen.getByRole('list', { name: 'People' })).getAllByRole('listitem').map((item) => item.firstChild?.textContent)).toEqual(['Ana', 'Ben']);
  });

  it('asks before it throws the estimates away', async () => {
    const { user, onUpdateStored } = await open();
    await answer(user, 'Ana', '35');
    await user.keyboard('{Escape}');
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Keep editing' }));
    expect(screen.getByText('Ana')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Discard' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(onUpdateStored).not.toHaveBeenCalled();
  });

  it('asks before it throws a round away, also once nobody is left in the next one', async () => {
    const { user } = await open();
    await answer(user, 'Ana', '20');
    await answer(user, 'Ben', '80');
    await user.click(showButton());
    await user.click(screen.getByRole('button', { name: 'Round 2' }));
    await user.click(screen.getByRole('button', { name: 'Remove Ana' }));
    await user.click(screen.getByRole('button', { name: 'Remove Ben' }));
    await user.keyboard('{Escape}');
    expect(screen.getByRole('alertdialog', { name: 'Discard this group estimate?' })).toBeInTheDocument();
  });

  it('names the costs its ECV counts as free', async () => {
    const { user } = await open({ financials: { ...makeProject().financials, validationCost: 0 } });
    await answer(user, 'Ana', '35');
    await answer(user, 'Ben', '45');
    await user.click(showButton());
    expect(screen.getByText('Testing cost not entered: counted as $0.')).toBeInTheDocument();
  });

  it('is not offered to an AI-adoption project, which has no ECV', () => {
    render(<FinancialsForm project={makeProject({ trackType: 'ai-adoption' })} gate={3} onUpdate={vi.fn()} onUpdateStored={vi.fn()} onEditCashFlows={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Estimate Pc' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Group estimate' })).toBeNull();
  });

  it('says beside the field what its value rests on, and nothing once another value is there', () => {
    const financials = {
      ...makeProject().financials,
      probabilityCommercialSuccess: 0.467,
      groupEstimates: [{ id: 'g1', probability: 'pc' as const, people: ['Ana', 'Ben'], rounds: [[0.2, 0.8], [0.35, 0.4, 0.45, 0.5, 0.5, 0.6]], before: 0.6, usedAt: '2026-12-25T12:00:00.000Z' }],
    };
    const form = (pc: number) => (
      <FinancialsForm project={makeProject({ financials: { ...financials, probabilityCommercialSuccess: pc } })} gate={3} onUpdate={vi.fn()} onUpdateStored={vi.fn()} onEditCashFlows={vi.fn()} />
    );
    const { rerender } = render(form(0.467));
    expect(screen.getByText('Group estimate of 6, Dec 25, 2026 · 35% to 60% · was 60%')).toBeInTheDocument();
    rerender(form(0.5));
    expect(screen.queryByText(/^Group estimate of/)).toBeNull();
  });

  it('has no axe violations, before the estimates show and after', async () => {
    const { user } = await open({ risks: [risk('The champion left')] });
    await answer(user, 'Ana', '35');
    await answer(user, 'Ben', '45');
    expect(await axe(document.body)).toHaveNoViolations();
    await user.click(showButton());
    expect(await axe(document.body)).toHaveNoViolations();
  });
});
