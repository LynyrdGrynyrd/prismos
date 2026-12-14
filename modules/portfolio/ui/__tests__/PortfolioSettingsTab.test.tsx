import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PortfolioSettingsTab } from '../PortfolioSettingsTab';

const { state, toast } = vi.hoisted(() => {
  return {
    state: {
      prismProjects: [],
      portfolioRevenue: 0,
      gridlockThreshold: 10,
      portfolioSettings: {
        defaultDiscountRate: 0.05,
        npviLookbackYears: 5,
        psModel: { type: 'lookup' },
        strategicBuckets: [{ id: 'b1', name: 'Incremental', targetAllocationPercent: 100 }],
      },
      updateDiscountRate: vi.fn(),
      updateNpviLookbackYears: vi.fn(),
      setPortfolioRevenue: vi.fn(),
      setGridlockThreshold: vi.fn(),
    },
    toast: { success: vi.fn(), error: vi.fn() },
  };
});

vi.mock('@/composition/store', () => ({
  useStore: (selector: (s: typeof state) => unknown) => selector(state),
}));
vi.mock('sonner', () => ({ toast }));

const writers = [
  state.updateDiscountRate,
  state.updateNpviLookbackYears,
  state.setPortfolioRevenue,
  state.setGridlockThreshold,
];

async function replace(label: RegExp, value: string) {
  const input = screen.getByLabelText(label);
  await userEvent.clear(input);
  await userEvent.type(input, value);
}

describe('PortfolioSettingsTab', () => {
  beforeEach(() => vi.clearAllMocks());

  it('has one Save for the whole tab and a label on every input', async () => {
    const { container } = render(<PortfolioSettingsTab />);

    // Besides Save, the only button opens the Ps model's sources.
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent)).toEqual([
      'Show 3 sources',
      'Save',
    ]);
    for (const label of [/discount rate/i, /npvi lookback/i, /portfolio revenue/i, /gridlock/i]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
    expect(await axe(container)).toHaveNoViolations();
  });

  it('names the Ps model for what it holds and cites its sources (P-09)', () => {
    render(<PortfolioSettingsTab />);
    expect(screen.getByText('Lookup table: 8 published points, 3 extrapolated')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show 3 sources' })).toBeInTheDocument();
  });

  it('saves only the fields that changed', async () => {
    render(<PortfolioSettingsTab />);

    await replace(/discount rate/i, '8');
    await replace(/gridlock/i, '12');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(state.updateDiscountRate).toHaveBeenCalledWith(0.08);
    expect(state.setGridlockThreshold).toHaveBeenCalledWith(12);
    expect(state.updateNpviLookbackYears).not.toHaveBeenCalled();
    expect(state.setPortfolioRevenue).not.toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledTimes(1);
  });

  it('saves nothing when any field is invalid', async () => {
    render(<PortfolioSettingsTab />);

    await replace(/discount rate/i, '8');
    await replace(/npvi lookback/i, '40');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(toast.error).toHaveBeenCalledWith('Lookback period must be between 1 and 20 years');
    for (const write of writers) expect(write).not.toHaveBeenCalled();
  });

  it('titles each section with a section heading (C-16)', () => {
    render(<PortfolioSettingsTab />);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Financial Defaults',
      'Portfolio Benchmarks',
      'Ps Conversion Model',
    ]);
  });

  it('has no bucket targets: they are on /strategy (S-06)', () => {
    render(<PortfolioSettingsTab />);
    expect(screen.queryByLabelText(/incremental/i)).toBeNull();
    expect(screen.queryByText(/^Total:/)).toBeNull();
  });
});
