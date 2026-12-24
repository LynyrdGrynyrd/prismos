import { Profiler } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { PrismProject } from '@/modules/projects/model';
import type { MonteCarloResult, StoredMonteCarlo } from '@/modules/financials/model/monte-carlo-schema';

// ---------------------------------------------------------------------------
// Store mock
// ---------------------------------------------------------------------------

const mockUpdateMonteCarlo = vi.fn();
const mockClearMonteCarlo = vi.fn();

let mockProject: PrismProject | undefined;

vi.mock('@/composition/store', () => ({
  useStore: (selector: (s: unknown) => unknown) =>
    selector({
      prismProjects: mockProject ? [mockProject] : [],
      updateMonteCarlo: mockUpdateMonteCarlo,
      clearMonteCarlo: mockClearMonteCarlo,
    }),
}));

vi.mock('../MonteCarloHistogram', () => ({
  MonteCarloHistogram: ({ result, notes }: { result: MonteCarloResult; notes: string }) => (
    <div data-testid="mc-histogram">histogram:{result.iterations} {notes}</div>
  ),
}));

import { MonteCarloTab } from '../MonteCarloTab';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const BASE_FINANCIALS = {
  devCost: 500,
  commercializationCost: 300,
  validationCost: 200,
  feasibilityCost: 100,
  discountRate: 0.05,
  cashFlows: [{ year: 0, amount: 1904 }],
  probabilityFeasibilitySuccess: 0.8,
  probabilityDevelopmentSuccess: 0.7,
  probabilityValidationSuccess: 0.8,
  probabilityCommercialSuccess: 0.6,
  probabilityTechnicalSuccess: 0.56,
  probabilityOverallSuccess: 0.336,
  resourcesRemaining: 400,
  resourcesRemainingUnit: 'dollars' as const,
  pv: 1904,
  ecv: 1000,
};

function makeProject(gateNumber: number = 3): PrismProject {
  return {
    id: 'proj-mc',
    portfolioId: 'demo',
    name: 'Robo-Picker',
    description: 'Test project',
    status: 'active',
    processVariant: 'full',
    trackType: 'commercial',
    gateNumber,
    stage: 'development',
    innovationType: 'adjacent',
    trl: 4,
    sponsor: 'Test Sponsor',
    lead: 'Test Lead',
    teamMembers: [],
    stakeholders: [],
    prismEvaluations: [],
    tags: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    financials: { ...BASE_FINANCIALS },
  };
}

/** A run of Gate 3, saved without the project's ECV, as an older version did. */
const SAVED: StoredMonteCarlo = {
  config: {
    iterations: 10000,
    pcDistribution: { type: 'triangular', min: 0.45, mode: 0.6, max: 0.75 },
    pdDistribution: { type: 'triangular', min: 0.5, mode: 0.625, max: 0.8 },
    pvDistribution: { type: 'triangular', min: 0.65, mode: 0.8, max: 0.95 },
  },
  gateNumber: 3,
  p10: 420000,
  p50: 1080000,
  p90: 2150000,
  mean: 1120000,
  probabilityPositive: 0.88,
  computedAt: '2025-06-10T12:05:00Z',
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('MonteCarloTab', () => {
  beforeEach(() => {
    mockUpdateMonteCarlo.mockReset();
    mockClearMonteCarlo.mockReset();
    mockProject = makeProject(3);
  });

  it('titles its inputs as a section, in the one heading rhythm (B-19)', () => {
    render(<MonteCarloTab projectId="proj-mc" />);
    expect(screen.getByRole('heading', { level: 2, name: 'How Sure Are the Estimates?' })).toBeInTheDocument();
  });

  describe('probability inputs (B-26)', () => {
    const field = (container: HTMLElement, id: string) => container.querySelector(`#${id}`) as HTMLInputElement;

    it('shows the default bounds without floating-point noise', () => {
      const { container } = render(<MonteCarloTab projectId="proj-mc" />);
      // 0.7 - 0.15 and 0.8 + 0.15 in floating point.
      expect(field(container, 'pd-development-success-min').value).toBe('55');
      expect(field(container, 'pv-validation-success-max').value).toBe('95');
      expect(field(container, 'pc-commercial-success-min').value).toBe('45');
    });

    it('says a value outside 0 to 100 is out of range, and leaves the other fields alone', async () => {
      const user = userEvent.setup();
      const { container } = render(<MonteCarloTab projectId="proj-mc" />);
      const min = field(container, 'pc-commercial-success-min');

      await user.clear(min);
      await user.type(min, '99999999');
      await user.tab();

      expect(min).toHaveValue(99999999);
      expect(min).toHaveAttribute('aria-invalid', 'true');
      expect(min).toHaveAccessibleDescription('Enter a percent from 0 to 100');
      expect(field(container, 'pc-commercial-success-mode').value).toBe('60');
      expect(field(container, 'pc-commercial-success-max').value).toBe('75');

      await user.clear(min);
      await user.type(min, '50');
      await user.tab();
      expect(min).not.toHaveAttribute('aria-invalid');
      expect(min.value).toBe('50');
    });

    // Owner, 2026-12-15: the mode of a triangle lies between its min and max; it was taken outside them.
    it('says a mode outside min to max is out of range, and keeps the last good one', async () => {
      const user = userEvent.setup();
      const { container } = render(<MonteCarloTab projectId="proj-mc" />);
      const mode = field(container, 'pc-commercial-success-mode');

      await user.clear(mode);
      await user.type(mode, '90');
      await user.tab();

      expect(mode).toHaveAttribute('aria-invalid', 'true');
      expect(mode).toHaveAccessibleDescription('Enter a percent from 45 to 75');

      await user.clear(mode);
      await user.type(mode, '70');
      await user.tab();
      expect(mode).not.toHaveAttribute('aria-invalid');
      expect(mode.value).toBe('70');
    });
  });

  describe('the payoff range', () => {
    const s = () => within(screen.getByRole('group', { name: 'S — Payoff' }));

    it('starts 20% either side of the PV, in whole dollars', () => {
      mockProject = { ...makeProject(3), financials: { ...BASE_FINANCIALS, pv: 11_949_613.881 } };
      render(<MonteCarloTab projectId="proj-mc" />);
      expect(s().getByLabelText('Lowest ($)')).toHaveValue('9,559,691');
      expect(s().getByLabelText('Most likely ($)')).toHaveValue('11,949,614');
      expect(s().getByLabelText('Highest ($)')).toHaveValue('14,339,537');
    });

    it('is drawn by the run and saved with it', async () => {
      const user = userEvent.setup();
      render(<MonteCarloTab projectId="proj-mc" />);
      const highest = s().getByLabelText('Highest ($)');
      await user.clear(highest);
      await user.type(highest, '5,000');
      await user.click(screen.getByRole('button', { name: /run 10,000 simulations/i }));
      await user.click(screen.getByRole('button', { name: /save results/i }));

      const { config } = mockUpdateMonteCarlo.mock.lastCall![1] as StoredMonteCarlo;
      expect(config.saleValueDistribution).toEqual({ type: 'triangular', min: 1523, mode: 1904, max: 5000 });
    });

    it('needs all its numbers, and keeps the peak inside them', async () => {
      const user = userEvent.setup();
      render(<MonteCarloTab projectId="proj-mc" />);
      const lowest = s().getByLabelText('Lowest ($)');
      await user.clear(lowest);
      await user.tab();
      expect(lowest).toHaveAccessibleDescription('Enter an amount');

      await user.click(s().getByRole('button', { name: 'Uniform' }));
      const highest = s().getByLabelText('Highest ($)');
      await user.clear(highest);
      await user.type(highest, '1,600{Enter}');
      // The PV is 1,904: back as a triangle, its peak cannot sit above the highest.
      await user.click(s().getByRole('button', { name: 'Triangular' }));
      expect(s().getByLabelText('Most likely ($)')).toHaveValue('1,600');
    });
  });

  it('asks only for the estimates still ahead at the gate', () => {
    mockProject = { ...makeProject(5), stage: 'launch' };
    render(<MonteCarloTab projectId="proj-mc" />);
    expect(screen.getAllByRole('group').map((group) => group.getAttribute('aria-label'))).toEqual(['S — Payoff', 'Pc — Commercial Success']);
  });

  // "100% of runs above $0" beside a project with a 30% chance of a gain misled without this.
  it("says with every result what the runs vary, and the project's own chance", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<MonteCarloTab projectId="proj-mc" />);
    await user.click(screen.getByRole('button', { name: /run 10,000 simulations/i }));
    // Pc 60% x Pd 70% x Pv 80%.
    const note =
      'This simulates the average (ECV), not the project: each run draws every estimate on its own, and costs are fixed. The project itself has a 34% chance of a gain.';
    expect(screen.getByTestId('mc-histogram')).toHaveTextContent(note);
    unmount();

    mockProject = { ...makeProject(3), financials: { ...BASE_FINANCIALS, monteCarlo: SAVED } };
    render(<MonteCarloTab projectId="proj-mc" />);
    expect(screen.getByText('Last Saved Results')).toBeInTheDocument();
    expect(screen.getByText(note)).toBeInTheDocument();
  });

  describe('a saved run the project has moved on from', () => {
    it('says it is out of date, shows none of its numbers, and runs again', async () => {
      const user = userEvent.setup();
      mockProject = { ...makeProject(3), financials: { ...BASE_FINANCIALS, monteCarlo: { ...SAVED, ecv: 999_999 } } };
      render(<MonteCarloTab projectId="proj-mc" />);

      expect(screen.getByText(/The run saved on Jun 10, 2025 used numbers the project has since changed\./)).toHaveTextContent(/^Out of date\./);
      expect(screen.queryByText('Last Saved Results')).toBeNull();
      expect(screen.queryByText('$1,080,000')).toBeNull();

      await user.click(screen.getByRole('button', { name: 'Run Again' }));
      expect(screen.getByTestId('mc-histogram')).toBeInTheDocument();
      expect(screen.queryByText(/Out of date/)).toBeNull();
    });

    it('can be cleared', async () => {
      const user = userEvent.setup();
      mockProject = { ...makeProject(3), financials: { ...BASE_FINANCIALS, monteCarlo: { ...SAVED, ecv: 999_999 } } };
      render(<MonteCarloTab projectId="proj-mc" />);
      await user.click(screen.getByRole('button', { name: 'Clear' }));
      expect(mockClearMonteCarlo).toHaveBeenCalledExactlyOnceWith('proj-mc');
    });
  });

  it('holds the payoff fixed for a run saved before it had a range', () => {
    mockProject = { ...makeProject(3), financials: { ...BASE_FINANCIALS, monteCarlo: SAVED } };
    render(<MonteCarloTab projectId="proj-mc" />);
    const s = within(screen.getByRole('group', { name: 'S — Payoff' }));
    for (const name of ['Lowest ($)', 'Most likely ($)', 'Highest ($)']) expect(s.getByLabelText(name)).toHaveValue('1,904');
  });

  it('has no axe violations with a stale run and its results', async () => {
    const user = userEvent.setup();
    mockProject = { ...makeProject(2), stage: 'business-case', financials: { ...BASE_FINANCIALS, monteCarlo: { ...SAVED, gateNumber: 3 } } };
    const { container } = render(<MonteCarloTab projectId="proj-mc" />);
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole('button', { name: 'Run Again' }));
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders distribution config forms for Pc, Pd, Pv', () => {
    render(<MonteCarloTab projectId="proj-mc" />);
    expect(screen.getByText(/Pc — Commercial Success/)).toBeInTheDocument();
    expect(screen.getByText(/Pd — Development Success/)).toBeInTheDocument();
    expect(screen.getByText(/Pv — Validation Success/)).toBeInTheDocument();
  });

  it('does NOT show Pf config at Gate 3', () => {
    render(<MonteCarloTab projectId="proj-mc" />);
    expect(screen.queryByText(/Pf — Feasibility/)).not.toBeInTheDocument();
  });

  it('shows Pf config only at Gate 2', () => {
    mockProject = { ...makeProject(2), stage: 'business-case' };
    render(<MonteCarloTab projectId="proj-mc" />);
    expect(screen.getByText(/Pf — Feasibility Success \(Gate 2\)/)).toBeInTheDocument();
  });

  it('Run button triggers simulation and shows histogram', async () => {
    const user = userEvent.setup();
    render(<MonteCarloTab projectId="proj-mc" />);

    await user.click(screen.getByRole('button', { name: /run 10,000 simulations/i }));

    // After simulation completes the histogram renders
    await waitFor(() => {
      expect(screen.getByTestId('mc-histogram')).toBeInTheDocument();
    }, { timeout: 3000 });
  });

  it('shows P10, P50, P90 summary cards after simulation', async () => {
    const user = userEvent.setup();
    render(<MonteCarloTab projectId="proj-mc" />);

    await user.click(screen.getByRole('button', { name: /run 10,000 simulations/i }));

    await waitFor(() => {
      expect(screen.getByText('P10 (downside)')).toBeInTheDocument();
      expect(screen.getByText('P50 (median)')).toBeInTheDocument();
      expect(screen.getByText('P90 (upside)')).toBeInTheDocument();
    }, { timeout: 3000 });
  });

  it('shows saved results only at the gate they were run at (G-09)', () => {
    mockProject = { ...makeProject(3), financials: { ...BASE_FINANCIALS, monteCarlo: SAVED } };
    const { unmount } = render(<MonteCarloTab projectId="proj-mc" />);
    expect(screen.getByText('Last Saved Results')).toBeInTheDocument();
    unmount();

    mockProject = { ...makeProject(4), financials: { ...BASE_FINANCIALS, monteCarlo: SAVED } };
    render(<MonteCarloTab projectId="proj-mc" />);
    expect(screen.queryByText('Last Saved Results')).not.toBeInTheDocument();
  });

  it('seeds the distributions from a summary only at its own gate (G-09)', () => {
    const saved = {
      config: {
        iterations: 10000,
        pcDistribution: { type: 'triangular' as const, min: 0.3, mode: 0.45, max: 0.6 },
        pdDistribution: { type: 'triangular' as const, min: 0.5, mode: 0.625, max: 0.8 },
        pvDistribution: { type: 'triangular' as const, min: 0.65, mode: 0.8, max: 0.95 },
      },
      gateNumber: 3,
      p10: 420000,
      p50: 1080000,
      p90: 2150000,
      mean: 1120000,
      probabilityPositive: 0.88,
      computedAt: '2025-06-10T12:05:00Z',
    };
    const pcMode = (container: HTMLElement) =>
      (container.querySelector('#pc-commercial-success-mode') as HTMLInputElement).value;

    mockProject = { ...makeProject(3), financials: { ...BASE_FINANCIALS, monteCarlo: saved } };
    const first = render(<MonteCarloTab projectId="proj-mc" />);
    expect(pcMode(first.container)).toBe('45');
    first.unmount();

    // After a Go to Gate 4 the Gate 3 run is hidden, so its inputs are too: Pc starts at the project's 60%.
    mockProject = { ...makeProject(4), financials: { ...BASE_FINANCIALS, monteCarlo: saved } };
    const { container } = render(<MonteCarloTab projectId="proj-mc" />);
    expect(pcMode(container)).toBe('60');
  });

  it('Save button calls updateMonteCarlo after simulation', async () => {
    const user = userEvent.setup();
    render(<MonteCarloTab projectId="proj-mc" />);

    await user.click(screen.getByRole('button', { name: /run 10,000 simulations/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /save results/i })).toBeInTheDocument();
    }, { timeout: 3000 });

    await user.click(screen.getByRole('button', { name: /save results/i }));

    expect(mockUpdateMonteCarlo).toHaveBeenCalledOnce();
    expect(mockUpdateMonteCarlo).toHaveBeenCalledWith(
      'proj-mc',
      expect.objectContaining({
        gateNumber: 3,
        p10: expect.any(Number),
        p50: expect.any(Number),
        p90: expect.any(Number),
        mean: expect.any(Number),
      }),
    );
  });

  it('commits one run once, with no second render (U-32)', async () => {
    const user = userEvent.setup();
    const commits: string[] = [];
    render(
      <Profiler id="mc" onRender={(_id, phase) => commits.push(phase)}>
        <MonteCarloTab projectId="proj-mc" />
      </Profiler>,
    );
    commits.length = 0;
    await user.click(screen.getByRole('button', { name: /run 10,000 simulations/i }));
    await waitFor(() => expect(screen.getByTestId('mc-histogram')).toBeInTheDocument());
    // Let any deferred work land before counting.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(commits).toEqual(['update']);
  });

  it('shows no simulation at Gate 1, never $0 results', () => {
    mockProject = { ...makeProject(1), stage: 'discovery' };
    render(<MonteCarloTab projectId="proj-mc" />);
    expect(screen.getByText('Too early at Gate 1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /run 10,000 simulations/i })).not.toBeInTheDocument();
  });

  it('has nothing to simulate without a cash flow', () => {
    mockProject = { ...makeProject(3), financials: { ...BASE_FINANCIALS, cashFlows: [] } };
    render(<MonteCarloTab projectId="proj-mc" />);
    expect(screen.getByText('Needs a cash flow')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /run 10,000 simulations/i })).toBeNull();
  });

  it('saves the inputs the run used, not inputs changed after it', async () => {
    const user = userEvent.setup();
    const { container } = render(<MonteCarloTab projectId="proj-mc" />);
    await user.click(screen.getByRole('button', { name: /run 10,000 simulations/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: /save results/i })).toBeInTheDocument());

    const mode = container.querySelector<HTMLInputElement>('#pc-commercial-success-mode')!;
    const before = Number(mode.value);
    await user.clear(mode);
    await user.type(mode, '70');
    await user.click(screen.getByRole('button', { name: /save results/i }));

    const saved = mockUpdateMonteCarlo.mock.lastCall![1] as { config: { pcDistribution: { mode: number } } };
    expect(saved.config.pcDistribution.mode).toBe(before / 100);
  });
});

