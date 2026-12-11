import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PortfolioSettingsTab } from '../PortfolioSettingsTab';

const { state, toast } = vi.hoisted(() => {
  const buckets = [
    { id: 'b1', name: 'Incremental', targetAllocationPercent: 30, color: '#2563EB' },
    { id: 'b2', name: 'Adjacent', targetAllocationPercent: 30, color: '#D97706' },
    { id: 'b3', name: 'Transformational', targetAllocationPercent: 40, color: '#7C3AED' },
  ];
  return {
    state: {
      prismProjects: [],
      portfolioRevenue: 0,
      gridlockThreshold: 10,
      portfolioSettings: {
        defaultDiscountRate: 0.05,
        npviLookbackYears: 5,
        psModel: { type: 'lookup' },
        strategicBuckets: buckets,
      },
      updateBucketTargets: vi.fn(),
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
  state.updateBucketTargets,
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
    for (const label of [/incremental/i, /discount rate/i, /npvi lookback/i, /portfolio revenue/i, /gridlock/i]) {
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
    expect(state.updateBucketTargets).not.toHaveBeenCalled();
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

  it('blocks Save until bucket targets sum to 100%', async () => {
    render(<PortfolioSettingsTab />);

    await replace(/incremental/i, '20');
    expect(screen.getByText('Total: 90% (must be 100%)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(toast.error).toHaveBeenCalledWith('Bucket targets must sum to 100%');
    for (const write of writers) expect(write).not.toHaveBeenCalled();
  });

  it('saves new bucket targets once they sum to 100%', async () => {
    render(<PortfolioSettingsTab />);

    await replace(/incremental/i, '20');
    await replace(/transformational/i, '50');
    expect(screen.getByText('Total: 100%')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(state.updateBucketTargets).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'b1', targetAllocationPercent: 20 }),
      expect.objectContaining({ id: 'b2', targetAllocationPercent: 30 }),
      expect.objectContaining({ id: 'b3', targetAllocationPercent: 50 }),
    ]);
  });
});
