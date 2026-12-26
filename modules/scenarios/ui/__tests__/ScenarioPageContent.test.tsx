import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { Scenario } from '@/modules/scenarios/model/scenario';
import { ScenarioPageContent } from '../ScenarioPageContent';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const SAVED: Scenario = {
  id: 'sc-saved',
  name: 'Saved',
  includedProjectIds: ['a', 'b'],
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const stored = () => useStore.getState().scenarios.find((s) => s.id === SAVED.id);

async function loadSaved(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('combobox', { name: 'Load saved scenario' }));
  await user.click(screen.getByRole('option', { name: 'Saved' }));
}

describe('ScenarioPageContent', () => {
  // Radix Select calls these, and jsdom lacks them.
  beforeAll(() => {
    Element.prototype.hasPointerCapture = () => false;
    Element.prototype.releasePointerCapture = () => undefined;
    Element.prototype.scrollIntoView = () => undefined;
  });

  beforeEach(() => {
    useStore.setState({
      prismProjects: [makeProject({ id: 'a', name: 'Alpha' }), makeProject({ id: 'b', name: 'Beta' })],
      scenarios: [SAVED],
      isScenariosHydrated: true,
    });
  });

  it('keeps edits to a loaded scenario on screen until Update stores them', async () => {
    const user = userEvent.setup();
    render(<ScenarioPageContent />);
    await loadSaved(user);

    await user.click(screen.getByRole('checkbox', { name: /^Beta/ }));
    expect(screen.getByRole('checkbox', { name: /^Beta/ })).not.toBeChecked();
    expect(stored()?.includedProjectIds).toEqual(['a', 'b']);
    await user.click(screen.getByRole('button', { name: 'None' }));
    expect(stored()?.includedProjectIds).toEqual(['a', 'b']);

    await user.click(screen.getByRole('checkbox', { name: /^Alpha/ }));
    await user.click(screen.getByRole('button', { name: 'Update' }));
    expect(stored()?.includedProjectIds).toEqual(['a']);
  });

  // The database refuses a link to a project that is gone, and nobody could untick one no longer listed.
  it('saves no project deleted since it was ticked, and holds the page while a saved scenario is loaded', async () => {
    const user = userEvent.setup();
    const { container } = render(<ScenarioPageContent />);
    expect(container.querySelector('[data-editing="true"]')).toBeNull();
    act(() => useStore.setState((s) => ({ prismProjects: s.prismProjects.filter(({ id }) => id !== 'b') })));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(useStore.getState().scenarios.at(-1)?.includedProjectIds).toEqual(['a']);
    expect(container.querySelector('[data-editing="true"]')).not.toBeNull();
  });

  it('holds the page from the first change to a new scenario', async () => {
    const user = userEvent.setup();
    const { container } = render(<ScenarioPageContent />);
    const holds = () => container.querySelector('[data-editing="true"]') !== null;
    expect(holds()).toBe(false);
    await user.click(screen.getByRole('checkbox', { name: /^Beta/ }));
    expect(holds()).toBe(true);

    await loadSaved(user);
    await user.click(screen.getByRole('combobox', { name: 'Load saved scenario' }));
    await user.click(screen.getAllByRole('option')[0]!);
    expect(holds()).toBe(false);
    await user.type(screen.getByLabelText('Scenario name'), ' 2');
    expect(holds()).toBe(true);
  });

  it('deletes the loaded scenario after asking, and keeps focus on the page', async () => {
    const user = userEvent.setup();
    render(<ScenarioPageContent />);
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
    await loadSaved(user);

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const ask = screen.getByRole('alertdialog', { name: 'Delete “Saved”?' });
    await user.click(within(ask).getByRole('button', { name: 'Cancel' }));
    expect(stored()).toBeDefined();

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete Scenario' }));
    await waitFor(() => expect(stored()).toBeUndefined());
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
    expect(screen.getByLabelText('Scenario name')).toHaveValue('My Scenario');
    await waitFor(() => expect(screen.getByLabelText('Scenario name')).toHaveFocus());
  });

  it('applies a budget run to the draft alone, and Undo puts the ticks back', async () => {
    const user = userEvent.setup();
    const { financials } = makeProject();
    useStore.setState({
      prismProjects: [
        makeProject({ id: 'a', name: 'Alpha', financials: { ...financials, ecv: 5_000_000, resourcesRemaining: 1_000_000 } }),
        makeProject({ id: 'b', name: 'Beta', financials: { ...financials, ecv: -807_000, resourcesRemaining: 1_000_000 } }),
      ],
    });
    render(<ScenarioPageContent />);
    await loadSaved(user);
    // One optimizer: one budget field and one Run on the page.
    expect(screen.getAllByRole('textbox', { name: /budget|constraint/i })).toHaveLength(1);
    await user.type(screen.getByLabelText('Budget ($)'), '9000000');
    await user.click(screen.getByRole('button', { name: 'Run' }));
    expect(screen.getByRole('checkbox', { name: /^Alpha/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /^Beta/ })).not.toBeChecked();
    expect(within(screen.getByRole('list', { name: 'Hold' })).getByText('Beta')).toBeInTheDocument();
    expect(stored()?.includedProjectIds).toEqual(['a', 'b']);
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByRole('checkbox', { name: /^Beta/ })).toBeChecked();

    // Stored with Update, a run can still be undone, and the next Update stores that.
    await user.click(screen.getByRole('button', { name: 'Run' }));
    await user.click(screen.getByRole('button', { name: 'Update' }));
    expect(stored()?.includedProjectIds).toEqual(['a']);
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await user.click(screen.getByRole('button', { name: 'Update' }));
    expect(stored()?.includedProjectIds).toEqual(['a', 'b']);
  });

  it('lets a role without edit:projects try scenarios but not save or delete them', async () => {
    const user = userEvent.setup();
    useStore.setState({ viewerRole: 'evaluator' });
    onTestFinished(() => useStore.setState({ viewerRole: null }));
    render(<ScenarioPageContent />);
    await loadSaved(user);

    await user.click(screen.getByRole('checkbox', { name: /^Beta/ }));
    expect(screen.getByRole('checkbox', { name: /^Beta/ })).not.toBeChecked();
    expect(screen.queryByRole('textbox', { name: 'Scenario name' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^(Save|Update|Delete)$/ })).toBeNull();
  });
});
