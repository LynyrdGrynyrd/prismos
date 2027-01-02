import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { PortfolioSettingsTab } from '../PortfolioSettingsTab';

const { state, toast } = vi.hoisted(() => {
  return {
    state: {
      viewerRole: null as 'director' | 'evaluator' | 'viewer' | null,
      prismPortfolio: { name: 'Pippin Portfolio' } as { name: string } | null,
      prismProjects: [],
      portfolioSettings: {
        defaultDiscountRate: 0.05,
        npviLookbackYears: 5,
        psModel: { type: 'lookup' },
        strategicBuckets: [{ id: 'b1', name: 'Incremental', targetAllocationPercent: 100 }],
        portfolioRevenue: 0,
        gridlockThreshold: 10,
        industryPreset: undefined as 'specialty-materials' | 'industrial-hardware' | 'general-digital' | undefined,
      },
      // Each resolves (or returns) whether its write was stored.
      updatePortfolioName: vi.fn((_name: string) => Promise.resolve(true)),
      updateIndustryPreset: vi.fn((_preset: string) => Promise.resolve(true)),
      updateDiscountRate: vi.fn((_rate: number) => Promise.resolve(true)),
      updateNpviLookbackYears: vi.fn((_years: number) => Promise.resolve(true)),
      setPortfolioRevenue: vi.fn((_revenue: number) => Promise.resolve(true)),
      setGridlockThreshold: vi.fn((_threshold: number) => Promise.resolve(true)),
    },
    toast: { success: vi.fn(), error: vi.fn() },
  };
});

vi.mock('@/composition/store', () => ({
  useStore: (selector: (s: typeof state) => unknown) => selector(state),
}));
vi.mock('sonner', () => ({ toast }));

const writers = [
  state.updatePortfolioName,
  state.updateIndustryPreset,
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

  it('reads the spend to date as a share of one year of revenue, with no benchmark, and a dash when none is entered', () => {
    const spent = () => screen.getByText('Spent to date, all projects').nextElementSibling;
    const { projects, revenue } = { projects: state.prismProjects, revenue: state.portfolioSettings.portfolioRevenue };
    onTestFinished(() => {
      state.prismProjects = projects;
      state.portfolioSettings.portfolioRevenue = revenue;
    });
    state.portfolioSettings.portfolioRevenue = 10_000_000;
    state.prismProjects = [{ financials: { actualCostByStage: { development: 4_000_000, testing: 480_000 } } }] as never;
    const { unmount } = render(<PortfolioSettingsTab />);
    expect(spent()).toHaveTextContent('45% of a year’s revenue');
    expect(screen.queryByText(/intensity|specialty chemicals/i)).toBeNull();
    unmount();
    state.prismProjects = [{ financials: {} }] as never;
    render(<PortfolioSettingsTab />);
    expect(spent()?.textContent).toBe('—');
  });

  it('has one Save for the whole tab and a label on every input', async () => {
    const { container } = render(<PortfolioSettingsTab />);

    // Besides Save, the only button opens the Ps model's sources.
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent)).toEqual([
      'Show 3 sources',
      'Save',
    ]);
    for (const label of [/portfolio name/i, /industry preset/i, /discount rate/i, /npvi lookback/i, /portfolio revenue/i, /gridlock/i]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
    expect(await axe(container)).toHaveNoViolations();
  });

  it('shows a role without edit:portfolio-config the settings, read-only, with no Save', () => {
    state.viewerRole = 'viewer';
    onTestFinished(() => {
      state.viewerRole = null;
    });
    render(<PortfolioSettingsTab />);
    for (const label of [/portfolio name/i, /industry preset/i, /discount rate/i, /npvi lookback/i, /portfolio revenue/i, /gridlock/i]) {
      expect(screen.getByLabelText(label)).toBeDisabled();
    }
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Show 3 sources' })).toBeEnabled();
  });

  it('names the Ps model for what it holds and cites its sources', () => {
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
    await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(1));
  });

  it('shows what another tab saves, and does not write it back with a change of its own', async () => {
    const settings = state.portfolioSettings;
    onTestFinished(() => {
      state.portfolioSettings = settings;
    });
    const { rerender } = render(<PortfolioSettingsTab />);
    await replace(/discount rate/i, '8');

    state.portfolioSettings = { ...settings, portfolioRevenue: 50_000_000 };
    rerender(<PortfolioSettingsTab />);
    expect(screen.getByLabelText(/portfolio revenue/i)).toHaveValue('50,000,000');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(state.updateDiscountRate).toHaveBeenCalledExactlyOnceWith(0.08);
    expect(state.setPortfolioRevenue).not.toHaveBeenCalled();
  });

  it('saves nothing when any field is invalid, and says why under the field', async () => {
    render(<PortfolioSettingsTab />);

    await replace(/discount rate/i, '8');
    await replace(/npvi lookback/i, '40');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    const lookback = screen.getByLabelText(/npvi lookback/i);
    expect(lookback).toHaveAttribute('aria-invalid', 'true');
    expect(lookback).toHaveAccessibleDescription('Enter whole years from 1 to 20.');
    expect(lookback).toHaveFocus();
    expect(screen.getByLabelText(/discount rate/i)).toHaveAttribute('aria-invalid', 'false');
    for (const write of writers) expect(write).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('refuses a part project as the gridlock threshold instead of cutting it to a whole one', async () => {
    render(<PortfolioSettingsTab />);

    await replace(/gridlock/i, '2.7');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    const capacity = screen.getByLabelText(/gridlock/i);
    expect(capacity).toHaveAccessibleDescription('Enter a whole number of projects, 1 or more.');
    expect(state.setGridlockThreshold).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();

    await replace(/gridlock/i, '3');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(capacity).toHaveAttribute('aria-invalid', 'false');
    expect(state.setGridlockThreshold).toHaveBeenCalledWith(3);
  });

  it('says "Settings saved" only when every write was stored', async () => {
    state.updateDiscountRate.mockImplementationOnce(() => Promise.resolve(false));
    render(<PortfolioSettingsTab />);

    await replace(/discount rate/i, '9');
    await replace(/gridlock/i, '12');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(state.updateDiscountRate).toHaveBeenCalledWith(0.09);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('does not say saved when the shared revenue write is refused', async () => {
    state.setPortfolioRevenue.mockImplementationOnce(() => Promise.resolve(false));
    render(<PortfolioSettingsTab />);

    await replace(/portfolio revenue/i, '5000000');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(state.setPortfolioRevenue).toHaveBeenCalledWith(5_000_000);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(toast.success).not.toHaveBeenCalled();
  });

  // Owner, 2026-12-15: a nine-digit revenue was a plain number box, with no thousands separators.
  it('shows the portfolio revenue with grouped digits', () => {
    state.portfolioSettings.portfolioRevenue = 75_000_000;
    onTestFinished(() => {
      state.portfolioSettings.portfolioRevenue = 0;
    });
    render(<PortfolioSettingsTab />);
    expect(screen.getByLabelText(/portfolio revenue/i)).toHaveValue('75,000,000');
  });

  it('titles each section with a section heading', () => {
    render(<PortfolioSettingsTab />);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Portfolio',
      'Financial Defaults',
      'Portfolio Size',
      'Ps Conversion Model',
    ]);
  });

  it('saves an edited portfolio name and rejects a blank name', async () => {
    render(<PortfolioSettingsTab />);
    const nameInput = screen.getByLabelText(/portfolio name/i);
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, '   ');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(nameInput).toHaveAttribute('aria-invalid', 'true');
    expect(nameInput).toHaveAccessibleDescription('Enter a portfolio name.');
    expect(state.updatePortfolioName).not.toHaveBeenCalled();

    await replace(/portfolio name/i, 'North Star R&D');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.updatePortfolioName).toHaveBeenCalledWith('North Star R&D');
    await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(1));
  });

  it('has no bucket targets: they are on /strategy', () => {
    render(<PortfolioSettingsTab />);
    expect(screen.queryByLabelText(/incremental/i)).toBeNull();
    expect(screen.queryByText(/^Total:/)).toBeNull();
  });
});
