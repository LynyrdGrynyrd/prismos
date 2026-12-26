import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject, ProjectRisk } from '@/modules/projects/model';
import { RiskRegisterCard } from '../RiskRegisterCard';

const THERE: ProjectRisk = {
  id: 'there', title: 'Haze above spec', category: 'technical', likelihood: 'high', impact: 'high', status: 'open', createdAt: '2026-12-01T00:00:00.000Z',
};
const PREMIUM = 'Converters never paid the premium';
const YIELD = 'The pilot line never held its yield';
const CHAMPION = 'The champion left';

const update = () => useStore.getState().updatePrismProject as ReturnType<typeof vi.fn>;
const pick = async (user: ReturnType<typeof userEvent.setup>, group: string, level: string) =>
  user.click(within(screen.getByRole('group', { name: group })).getByRole('button', { name: level }));

/** Opens the dialog, types the reasons and goes on to rating them. */
async function typeReasons(user: ReturnType<typeof userEvent.setup>, text: string) {
  render(<RiskRegisterCard projectId="proj-1" />);
  await user.click(screen.getByRole('button', { name: 'Premortem' }));
  await screen.findByRole('dialog', { name: 'Premortem' });
  await user.click(screen.getByRole('textbox', { name: /The project has failed/ }));
  await user.paste(text);
  await user.click(screen.getByRole('button', { name: 'Next' }));
}

describe('PremortemDialog', () => {
  beforeAll(() => {
    // Radix Select calls these, and jsdom lacks them.
    Element.prototype.hasPointerCapture = () => false;
    Element.prototype.releasePointerCapture = () => undefined;
    Element.prototype.scrollIntoView = () => undefined;
  });

  beforeEach(() => {
    const project: PrismProject = { ...makeProject({ gate: 3 }), id: 'proj-1', risks: [THERE] };
    useStore.setState({ prismProjects: [project], updatePrismProject: vi.fn(), viewerRole: null });
  });

  it('turns the reasons kept and rated into open risks, saved in one go after those already there', async () => {
    const user = userEvent.setup();
    await typeReasons(user, `${PREMIUM}\n\n  ${YIELD} \n${CHAMPION}\n${PREMIUM}`);

    // The blank line and the repeat are gone.
    expect(within(screen.getByRole('dialog')).getAllByRole('listitem')).toHaveLength(3);
    expect(within(screen.getByRole('group', { name: `Likelihood of ${PREMIUM}` })).getByRole('button', { name: 'Low' })).toHaveFocus();

    await user.click(screen.getByRole('button', { name: `Remove ${CHAMPION}` }));
    await user.click(screen.getByRole('combobox', { name: `Category of ${PREMIUM}` }));
    await user.click(screen.getByRole('option', { name: 'Market' }));
    await pick(user, `Likelihood of ${PREMIUM}`, 'High');
    await pick(user, `Impact of ${PREMIUM}`, 'Medium');
    await pick(user, `Likelihood of ${YIELD}`, 'Low');
    await pick(user, `Impact of ${YIELD}`, 'High');
    await user.click(screen.getByRole('button', { name: 'Add 2 risks' }));

    expect(update()).toHaveBeenCalledOnce();
    const added = { id: expect.any(String), status: 'open', createdAt: expect.any(String) };
    expect(update().mock.calls[0]).toEqual(['proj-1', {
      risks: [
        THERE,
        { ...added, title: PREMIUM, category: 'market', likelihood: 'high', impact: 'medium' },
        { ...added, title: YIELD, category: 'other', likelihood: 'low', impact: 'high' },
      ],
    }]);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Premortem' })).toHaveFocus());
  });

  it('saves nothing while a reason is unrated, and names it', async () => {
    const user = userEvent.setup();
    await typeReasons(user, `${PREMIUM}\n${YIELD}`);
    await pick(user, `Likelihood of ${PREMIUM}`, 'High');
    await pick(user, `Impact of ${PREMIUM}`, 'Medium');
    await pick(user, `Likelihood of ${YIELD}`, 'Low');
    await user.click(screen.getByRole('button', { name: 'Add 2 risks' }));

    expect(update()).not.toHaveBeenCalled();
    const missed = screen.getByRole('group', { name: `Impact of ${YIELD}` });
    expect(missed).toHaveAccessibleDescription('Pick an impact');
    await waitFor(() => expect(within(missed).getByRole('button', { name: 'Low' })).toHaveFocus());
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });

  it('keeps the ratings given when someone goes back to add a reason', async () => {
    const user = userEvent.setup();
    await typeReasons(user, PREMIUM);
    await pick(user, `Impact of ${PREMIUM}`, 'High');
    await user.click(screen.getByRole('button', { name: 'Back' }));
    await user.type(screen.getByRole('textbox', { name: /The project has failed/ }), `\n${YIELD}`);
    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(within(screen.getByRole('group', { name: `Impact of ${PREMIUM}` })).getByRole('button', { name: 'High' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Add 2 risks' })).toBeInTheDocument();
  });

  it('asks for a reason before it goes on', async () => {
    const user = userEvent.setup();
    await typeReasons(user, ' \n ');
    expect(screen.getByRole('textbox', { name: /The project has failed/ })).toHaveAccessibleDescription('Enter a reason');
  });

  it('asks before it throws the reasons away, and closes at once when there are none', async () => {
    const user = userEvent.setup();
    await typeReasons(user, PREMIUM);
    await user.keyboard('{Escape}');
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Keep editing' }));
    expect(screen.getByRole('group', { name: `Impact of ${PREMIUM}` })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Discard' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(update()).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Premortem' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('is not offered to a role that cannot edit the project', () => {
    useStore.setState({ viewerRole: 'evaluator' });
    render(<RiskRegisterCard projectId="proj-1" />);
    expect(screen.queryByRole('button', { name: 'Premortem' })).toBeNull();
  });

  it('has no axe violations', async () => {
    const user = userEvent.setup();
    await typeReasons(user, PREMIUM);
    expect(await axe(document.body)).toHaveNoViolations();
  });
});
