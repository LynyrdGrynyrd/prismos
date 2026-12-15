import { Profiler } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { PrismProject } from '@/modules/projects/model';
import type { MonteCarloResult } from '@/modules/financials/model/monte-carlo-schema';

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

// Mock the histogram sub-component — it does complex canvas/SVG work
vi.mock('../MonteCarloHistogram', () => ({
  MonteCarloHistogram: ({ result }: { result: MonteCarloResult }) => (
    <div data-testid="mc-histogram">histogram:{result.iterations}</div>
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
  cashFlows: [],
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
    expect(screen.getByRole('heading', { level: 2, name: 'Probability Distributions' })).toBeInTheDocument();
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
      expect(min).toHaveAccessibleDescription('Enter 0 to 100');
      expect(field(container, 'pc-commercial-success-mode').value).toBe('60');
      expect(field(container, 'pc-commercial-success-max').value).toBe('75');

      await user.clear(min);
      await user.type(min, '50');
      await user.tab();
      expect(min).toHaveAttribute('aria-invalid', 'false');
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
      expect(mode).toHaveAccessibleDescription('Enter 45 to 75');

      await user.clear(mode);
      await user.type(mode, '70');
      await user.tab();
      expect(mode).toHaveAttribute('aria-invalid', 'false');
      expect(mode.value).toBe('70');
    });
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
    mockProject = makeProject(2);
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
    const saved = {
      config: {
        iterations: 10000,
        pcDistribution: { type: 'triangular' as const, min: 0.45, mode: 0.6, max: 0.75 },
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
    mockProject = { ...makeProject(3), financials: { ...BASE_FINANCIALS, monteCarlo: saved } };
    const { unmount } = render(<MonteCarloTab projectId="proj-mc" />);
    expect(screen.getByText('Last Saved Results')).toBeInTheDocument();
    unmount();

    mockProject = { ...makeProject(4), financials: { ...BASE_FINANCIALS, monteCarlo: saved } };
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
    mockProject = makeProject(1);
    render(<MonteCarloTab projectId="proj-mc" />);
    expect(screen.getByText('Too early for ECV')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /run 10,000 simulations/i })).not.toBeInTheDocument();
  });

  it('saves the inputs the run used, not inputs changed after it', async () => {
    const user = userEvent.setup();
    const { container } = render(<MonteCarloTab projectId="proj-mc" />);
    await user.click(screen.getByRole('button', { name: /run 10,000 simulations/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: /save results/i })).toBeInTheDocument());

    const mode = container.querySelector<HTMLInputElement>('input[id$="-mode"]')!;
    const before = Number(mode.value);
    await user.clear(mode);
    await user.type(mode, '70');
    await user.click(screen.getByRole('button', { name: /save results/i }));

    const saved = mockUpdateMonteCarlo.mock.lastCall![1] as { config: { pcDistribution: { mode: number } } };
    expect(saved.config.pcDistribution.mode).toBe(before / 100);
  });
});

