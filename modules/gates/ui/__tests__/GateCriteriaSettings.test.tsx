import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { useStore } from '@/composition/store';
import { DEFAULT_PORTFOLIO_SETTINGS, type PortfolioSettings } from '@/modules/portfolio/model';
import { GateCriteriaSettings } from '../GateCriteriaSettings';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const { updateGateTemplates } = useStore.getState();
const OWN: PortfolioSettings['gateTemplates'] = { ...DEFAULT_PORTFOLIO_SETTINGS.gateTemplates, '3': { mustMeet: ['Pilot in spec'], shouldMeet: ['Margin target met'] } };
const field = (gate: number, list: 'Must' | 'Should') => screen.getByRole('textbox', { name: `Gate ${gate}: ${list} meet, one per line` });
const stored = () => useStore.getState().portfolioSettings.gateTemplates;

beforeEach(() => {
  vi.mocked(toast.success).mockClear();
  useStore.setState((state) => ({ updateGateTemplates, portfolioSettings: { ...state.portfolioSettings, gateTemplates: OWN } }));
});

describe('GateCriteriaSettings', () => {
  it('lists each gate with its criteria, and saves the ones edited', async () => {
    const { container } = render(<GateCriteriaSettings />);
    expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual(['Gate 1', 'Gate 2', 'Gate 3', 'Gate 4', 'Gate 5']);
    expect(field(3, 'Must')).toHaveValue('Pilot in spec');
    expect(await axe(container)).toHaveNoViolations();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();

    fireEvent.change(field(3, 'Must'), { target: { value: 'Pilot in spec\n\n  Lead customer agreed \n' } });
    fireEvent.change(field(5, 'Should'), { target: { value: '' } });
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Gate criteria saved'));
    expect(stored()['3']).toEqual({ mustMeet: ['Pilot in spec', 'Lead customer agreed'], shouldMeet: ['Margin target met'] });
    expect(stored()['5']).toEqual({ ...OWN['5'], shouldMeet: [] });
    expect(stored()['4']).toEqual(OWN['4']);
    expect(field(3, 'Must')).toHaveValue('Pilot in spec\nLead customer agreed');
  });

  it('puts one gate back to the defaults, to save', async () => {
    render(<GateCriteriaSettings />);
    expect(screen.getByRole('button', { name: 'Reset Gate 4 to the defaults' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Reset Gate 3 to the defaults' }));
    expect(field(3, 'Must')).toHaveValue(DEFAULT_PORTFOLIO_SETTINGS.gateTemplates['3']!.mustMeet.join('\n'));
    expect(stored()['3']).toEqual(OWN['3']);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(stored()['3']).toEqual(DEFAULT_PORTFOLIO_SETTINGS.gateTemplates['3']));
  });

  it('refuses a criterion listed twice, and says which', async () => {
    render(<GateCriteriaSettings />);
    fireEvent.change(field(3, 'Should'), { target: { value: 'Team in place\nTeam in place' } });
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(field(3, 'Should')).toHaveAccessibleDescription('“Team in place” is listed twice.');
    await waitFor(() => expect(field(3, 'Should')).toHaveFocus());
    expect(stored()['3']).toEqual(OWN['3']);
  });

  it('keeps the text and says nothing was saved when the write is refused', async () => {
    useStore.setState({ updateGateTemplates: () => Promise.resolve(false) });
    render(<GateCriteriaSettings />);
    fireEvent.change(field(3, 'Must'), { target: { value: 'Lead customer agreed' } });
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(field(3, 'Must')).toHaveValue('Lead customer agreed');
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('is read-only to a role that may not change settings', () => {
    useStore.setState({ viewerRole: 'evaluator' });
    onTestFinished(() => useStore.setState({ viewerRole: null }));
    render(<GateCriteriaSettings />);
    expect(field(3, 'Must')).toBeDisabled();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
