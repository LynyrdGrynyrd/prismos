import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import packageJson from '@/package.json';

const { mockLoadPrismData, mockReplaceAll, auth } = vi.hoisted(() => ({
  mockLoadPrismData: vi.fn(),
  mockReplaceAll: vi.fn(),
  auth: { enabled: false, role: null as string | null },
}));

vi.mock('@/platform/runtime/auth-flag', () => ({ isAuthEnabled: () => auth.enabled }));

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
    loadFailures: [],
    // The store holds a role only when auth is on (StoreProvider).
    get viewerRole() {
      return auth.enabled ? auth.role : null;
    },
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
    updatePortfolioName: vi.fn(async () => true),
    updateIndustryPreset: vi.fn(async () => true),
    updateBucketTargets: vi.fn(),
    updateDiscountRate: vi.fn(),
    updateNpviLookbackYears: vi.fn(),
    loadPrismData: mockLoadPrismData,
    loadIdeas: vi.fn(async () => {}),
    loadPortfolio: vi.fn(async () => {}),
    loadGateReviews: vi.fn(),
    loadScenarios: vi.fn(),
    loadPostLaunchReviews: vi.fn(),
    loadObjectives: vi.fn(),
    loadScorecards: vi.fn(),
  };
  return {
    useStore: Object.assign(
      (selector: (s: Record<string, unknown>) => unknown) => selector(state),
      { getState: () => state, setState: vi.fn(), subscribe: () => () => {} },
    ),
  };
});

// Mock import-export to avoid file system issues in tests
vi.mock('@/composition/data/import-export', () => ({
  exportToJson: vi.fn(() => '{}'),
  importFromJson: vi.fn(() => ({ error: 'it is not a Pippin export.' })),
}));

vi.mock('@/modules/projects/model/project-csv', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/modules/projects/model/project-csv')>()),
  exportProjectsToCsv: vi.fn(() => ''),
}));

vi.mock('@/composition/data/replace-all', () => ({
  replaceAll: mockReplaceAll,
}));

import { localStorageDAL } from '@/composition/data/dal-client';
import { setDAL } from '@/composition/store/dal-provider';
import { SettingsTabs } from '../SettingsTabs';

describe('SettingsTabs', () => {
  beforeEach(() => {
    mockLoadPrismData.mockReset();
    mockReplaceAll.mockReset();
    setDAL(localStorageDAL);
    auth.enabled = false;
    auth.role = null;
  });

  it.each([
    [false, 'director', false],
    [true, 'evaluator', false],
    [true, 'viewer', false],
    [true, null, false],
    [true, 'director', true],
  ])('with auth %s and role %s, shows the Team tab: %s', (enabled, role, shown) => {
    auth.enabled = enabled;
    auth.role = role;
    render(<SettingsTabs />);
    expect(screen.queryByRole('tab', { name: 'Team' }) !== null).toBe(shown);
  });

  it('opens the invite controls on the Team tab for a director', async () => {
    auth.enabled = true;
    auth.role = 'director';
    vi.stubGlobal('fetch', vi.fn(async () => new Response('[]')));
    const user = userEvent.setup();
    render(<SettingsTabs />);

    await user.click(screen.getByRole('tab', { name: 'Team' }));

    expect(screen.getByRole('button', { name: 'Create invite' })).toBeInTheDocument();
    expect(await screen.findByText('None')).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it('renders all four tab triggers in a named tab list', () => {
    render(<SettingsTabs />);
    expect(screen.getByRole('tablist', { name: 'Settings sections' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Portfolio' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Data Management' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Display' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'About' })).toBeInTheDocument();
  });

  it('fills the selected tab, so it is not marked by text color alone', async () => {
    const user = userEvent.setup();
    render(<SettingsTabs />);
    const fill = ['data-[state=active]:bg-primary', 'data-[state=active]:text-primary-foreground'];

    for (const tab of screen.getAllByRole('tab')) expect(tab).toHaveClass(...fill);
    expect(screen.getByRole('tab', { name: 'Portfolio' })).toHaveAttribute('data-state', 'active');
    await user.click(screen.getByRole('tab', { name: 'Display' }));
    expect(screen.getByRole('tab', { name: 'Display' })).toHaveAttribute('data-state', 'active');
    expect(screen.getByRole('tab', { name: 'Portfolio' })).toHaveAttribute('data-state', 'inactive');
  });

  // Radix unmounts a hidden tab, so an unsaved edit in Portfolio was lost on a switch.
  it('keeps an unsaved Portfolio edit across a tab switch', async () => {
    const user = userEvent.setup();
    render(<SettingsTabs />);
    const rate = screen.getByLabelText('Risk-free discount rate for new projects (%)');
    await user.clear(rate);
    await user.type(rate, '9');

    await user.click(screen.getByRole('tab', { name: 'Display' }));
    expect(screen.queryByLabelText('Risk-free discount rate for new projects (%)')).not.toBeVisible();
    await user.click(screen.getByRole('tab', { name: 'Portfolio' }));

    expect(screen.getByLabelText('Risk-free discount rate for new projects (%)')).toHaveValue(9);
  });

  it('passes vitest-axe WCAG AA audit with the filled selected tab', async () => {
    const { container } = render(<SettingsTabs />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has no strategic bucket inputs in the default Portfolio tab: they are on /strategy', () => {
    render(<SettingsTabs />);
    expect(screen.getByLabelText('Risk-free discount rate for new projects (%)')).toBeInTheDocument();
    expect(screen.queryByLabelText('Incremental (%)')).toBeNull();
  });

  it('renders discount rate and NPVI lookback fields', () => {
    render(<SettingsTabs />);
    expect(screen.getByLabelText('Risk-free discount rate for new projects (%)')).toBeInTheDocument();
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

  it.each([
    ['Data Management', ['Export', 'Import', 'Demo Data', 'Danger Zone']],
    ['Display', ['Theme']],
    ['About', ['About Pippin']],
  ])('gives the %s tab a heading per section', async (tab, headings) => {
    const user = userEvent.setup();
    render(<SettingsTabs />);

    await user.click(screen.getByRole('tab', { name: tab }));

    for (const name of headings) expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument();
  });

  it('renders About tab with version and license', async () => {
    const user = userEvent.setup();
    render(<SettingsTabs />);

    await user.click(screen.getByText('About'));

    expect(screen.getByText(packageJson.version)).toBeInTheDocument();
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

    await waitFor(() => expect(mockReplaceAll).toHaveBeenCalledTimes(1));
    expect(mockReplaceAll.mock.calls[0]?.[0]).toMatchObject({ portfolio: { id: portfolioId } });
    await waitFor(() => expect(mockLoadPrismData).toHaveBeenCalled());
  });

  it('replaces shared data and reloads when clearing data', async () => {
    const user = userEvent.setup();
    render(<SettingsTabs />);

    await user.click(screen.getByText('Data Management'));
    await user.click(screen.getByTestId('clear-all-btn'));
    await user.click(screen.getByRole('button', { name: 'Yes, clear everything' }));

    await waitFor(() =>
      expect(mockReplaceAll).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ projects: [], ideas: [], gateReviews: [], postLaunchReviews: [], scenarios: [] }),
        { forgetBrowserData: true, replacedBy: 'Clear All Data', expectedVersions: expect.any(String), onBrowserDataError: expect.any(Function) },
      ),
    );
    await waitFor(() => expect(mockLoadPrismData).toHaveBeenCalled());
  });
});
