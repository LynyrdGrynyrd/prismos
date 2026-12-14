import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { Scenario } from '@/modules/scenarios/model/scenario';
import { ScenarioPageContent } from '../ScenarioPageContent';

vi.mock('../OptimizerCompareCard', () => ({ OptimizerCompareCard: () => null }));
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

  it('keeps edits to a loaded scenario on screen until Update stores them (A-12)', async () => {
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

  it('deletes the loaded scenario after asking, and keeps focus on the page (A-13)', async () => {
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

  it('lets a role without edit:projects try scenarios but not save or delete them (D-02)', async () => {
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
