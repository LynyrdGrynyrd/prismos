import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NO_VALUE } from '@/shared/lib/format-utils';
import { EcvGateCalculator } from '../EcvGateCalculator';
import { EcvStandardCalculator } from '../EcvStandardCalculator';
import { FuzzyPayoffCalculator } from '../FuzzyPayoffCalculator';
import { NpviCalculator } from '../NpviCalculator';
import { ProductivityIndexCalculator } from '../ProductivityIndexCalculator';

const { toastSuccess, toastError } = vi.hoisted(() => ({ toastSuccess: vi.fn(), toastError: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: toastSuccess, error: toastError } }));

const CALCULATORS = [
  ['ECV Standard', EcvStandardCalculator],
  ['ECV Gate-Specific', EcvGateCalculator],
  ['NPVI', NpviCalculator],
  ['Productivity Index', ProductivityIndexCalculator],
  ['Fuzzy Pay-Off', FuzzyPayoffCalculator],
] as const;

/** Copy Values says whether the copy worked, and never copies "N/A" or "undefined" (C-15). */
describe('calculator Copy Values', () => {
  beforeEach(() => {
    toastSuccess.mockClear();
    toastError.mockClear();
  });

  it.each(CALCULATORS)('%s confirms a copy', async (_name, Calculator) => {
    const user = userEvent.setup();
    render(<Calculator />);

    await user.click(screen.getByRole('button', { name: 'Copy Values' }));

    expect(toastSuccess).toHaveBeenCalledWith('Values copied.');
    expect(await navigator.clipboard.readText()).not.toMatch(/N\/A|undefined/);
  });

  it.each(CALCULATORS)('%s reports a refused copy and claims nothing', async (_name, Calculator) => {
    const user = userEvent.setup();
    // jsdom has no execCommand, so the fallback fails too.
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('Write permission denied.'));
    render(<Calculator />);

    await user.click(screen.getByRole('button', { name: 'Copy Values' }));

    await vi.waitFor(() => expect(toastError).toHaveBeenCalledWith('Could not copy the values.'));
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(screen.queryByText('Copied')).not.toBeInTheDocument();
    vi.restoreAllMocks();
  });

  it('copies NO_VALUE for a PI with no resources remaining, not "undefinedx"', async () => {
    const user = userEvent.setup();
    render(<ProductivityIndexCalculator />);
    await user.clear(screen.getByLabelText('Resources Remaining'));

    await user.click(screen.getByRole('button', { name: 'Copy Values' }));

    expect(await navigator.clipboard.readText()).toContain(`PI: ${NO_VALUE}`);
  });

  it('copies NO_VALUE for an ECV with an empty input', async () => {
    const user = userEvent.setup();
    render(<EcvStandardCalculator />);
    await user.clear(screen.getByLabelText(/^Pts/));

    await user.click(screen.getByRole('button', { name: 'Copy Values' }));

    expect(await navigator.clipboard.readText()).toContain(`ECV: ${NO_VALUE}`);
  });
});
