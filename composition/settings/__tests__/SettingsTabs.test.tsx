import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { describe, expect, it, vi } from 'vitest';

const { mockLoadPrismData, mockReplaceAll } = vi.hoisted(() => ({
  mockLoadPrismData: vi.fn(),
  mockReplaceAll: vi.fn(),
}));

// Mock next-themes
vi.mock('next-themes', () => ({
  useTheme: () => ({
    resolvedTheme: 'light',
    setTheme: vi.fn(),
  }),
}));

// Mock store
vi.mock('@/composition/store', () => {
  const state = {
    prismProjects: [],
    prismIdeas: [],
    gateReviews: [],
    postLaunchReviews: [],
    scenarios: [],
    objectives: [],
    scorecards: [],
    prismPortfolio: null,
    portfolioSettings: {
      defaultDiscountRate: 0.05,
      npviLookbackYears: 5,
      psModel: { type: 'lookup' },
      strategicBuckets: [
        { id: 'b1', name: 'Incremental', targetAllocationPercent: 30 },
        { id: 'b2', name: 'Adjacent', targetAllocationPercent: 30 },
        { id: 'b3', name: 'Transformational', targetAllocationPercent: 40 },
      ],
      gateTemplates: {},
    },
    updateBucketTargets: vi.fn(),
    updateDiscountRate: vi.fn(),
    updateNpviLookbackYears: vi.fn(),
    updatePsModel: vi.fn(),
    loadPrismData: mockLoadPrismData,
    loadPortfolioSettings: vi.fn(),
    loadGateReviews: vi.fn(),
    loadScenarios: vi.fn(),
    loadPostLaunchReviews: vi.fn(),
    loadObjectives: vi.fn(),
    loadScorecards: vi.fn(),
  };
  return {
    useStore: Object.assign(
      (selector: (s: Record<string, unknown>) => unknown) => selector(state),
      { getState: () => state, setState: vi.fn() },
    ),
  };
});

// Mock import-export to avoid file system issues in tests
vi.mock('@/composition/data/import-export', () => ({
  exportToJson: vi.fn(() => '{}'),
  importFromJson: vi.fn(() => null),
}));

vi.mock('@/modules/projects/model/project-csv', () => ({
  exportProjectsToCsv: vi.fn(() => ''),
}));

vi.mock('@/composition/data/replace-all', () => ({
  replaceAll: mockReplaceAll,
}));

import { SettingsTabs } from '../SettingsTabs';

describe('SettingsTabs', () => {
  beforeEach(() => {
    mockLoadPrismData.mockReset();
    mockReplaceAll.mockReset();
  });

  it('renders all four tab triggers in a named tab list', () => {
    render(<SettingsTabs />);
    expect(screen.getByRole('tablist', { name: 'Settings sections' })).toBeInTheDocument();
    expect(screen.getByText('Portfolio')).toBeInTheDocument();
    expect(screen.getByText('Data Management')).toBeInTheDocument();
    expect(screen.getByText('Display')).toBeInTheDocument();
    expect(screen.getByText('About')).toBeInTheDocument();
  });

  it('fills the selected tab, so it is not marked by text color alone (U-07)', async () => {
    const user = userEvent.setup();
    render(<SettingsTabs />);
    const fill = ['data-[state=active]:bg-primary', 'data-[state=active]:text-primary-foreground'];

    for (const tab of screen.getAllByRole('tab')) expect(tab).toHaveClass(...fill);
    expect(screen.getByRole('tab', { name: 'Portfolio' })).toHaveAttribute('data-state', 'active');
    await user.click(screen.getByRole('tab', { name: 'Display' }));
    expect(screen.getByRole('tab', { name: 'Display' })).toHaveAttribute('data-state', 'active');
    expect(screen.getByRole('tab', { name: 'Portfolio' })).toHaveAttribute('data-state', 'inactive');
  });

  it('passes vitest-axe WCAG AA audit with the filled selected tab', async () => {
    const { container } = render(<SettingsTabs />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has no strategic bucket inputs in the default Portfolio tab: they are on /strategy (S-06)', () => {
    render(<SettingsTabs />);
    expect(screen.getByLabelText('Discount rate for new projects (%)')).toBeInTheDocument();
    expect(screen.queryByLabelText('Incremental (%)')).toBeNull();
  });

  it('renders discount rate and NPVI lookback fields', () => {
    render(<SettingsTabs />);
    expect(screen.getByLabelText('Discount rate for new projects (%)')).toBeInTheDocument();
    expect(screen.getByLabelText('NPVI lookback (years)')).toBeInTheDocument();
  });

  it('shows current Ps model type', () => {
    render(<SettingsTabs />);
    expect(screen.getByText('Lookup table: 8 published points, 3 extrapolated')).toBeInTheDocument();
  });

  it('renders export/import buttons when Data Management tab is clicked', async () => {
    const user = userEvent.setup();
    render(<SettingsTabs />);

    await user.click(screen.getByText('Data Management'));

    expect(screen.getByTestId('export-json-btn')).toBeInTheDocument();
    expect(screen.getByTestId('export-csv-btn')).toBeInTheDocument();
    expect(screen.getByTestId('import-json-btn')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Load Specialty Materials' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Load Cooper Case Studies' })).toBeInTheDocument();
    expect(screen.getByTestId('clear-all-btn')).toBeInTheDocument();
  });

  it('renders About tab with version and license', async () => {
    const user = userEvent.setup();
    render(<SettingsTabs />);

    await user.click(screen.getByText('About'));

    expect(screen.getByText('0.4.0')).toBeInTheDocument();
    expect(screen.getByText('MIT')).toBeInTheDocument();
    expect(screen.getByText('Robert G. Cooper')).toBeInTheDocument();
    expect(screen.getByText('GitHub')).toBeInTheDocument();
  });

  it.each([
    ['Load Specialty Materials', 'demo-portfolio-materials'],
    ['Load Cooper Case Studies', 'demo-portfolio-cooper-2025'],
  ])('%s replaces shared data with that set and reloads', async (name, portfolioId) => {
    const user = userEvent.setup();
    render(<SettingsTabs />);

    await user.click(screen.getByText('Data Management'));
    await user.click(screen.getByRole('button', { name }));
    await user.click(screen.getByRole('button', { name: 'Replace all data' }));

    expect(mockReplaceAll).toHaveBeenCalledTimes(1);
    expect(mockReplaceAll.mock.calls[0]?.[0]).toMatchObject({ portfolio: { id: portfolioId } });
    await waitFor(() => expect(mockLoadPrismData).toHaveBeenCalled());
  });

  it('replaces shared data and reloads when clearing data', async () => {
    const user = userEvent.setup();
    render(<SettingsTabs />);

    await user.click(screen.getByText('Data Management'));
    await user.click(screen.getByTestId('clear-all-btn'));
    await user.click(screen.getByRole('button', { name: 'Yes, clear everything' }));

    expect(mockReplaceAll).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ projects: [], ideas: [], gateReviews: [], postLaunchReviews: [], scenarios: [] }),
      { forgetBrowserData: true },
    );
    await waitFor(() => expect(mockLoadPrismData).toHaveBeenCalled());
  });
});
