import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { PrismProject } from '@/modules/projects/model';

// ---------------------------------------------------------------------------
// Store mock
// ---------------------------------------------------------------------------

const mockUpdateFuzzyPayoff = vi.fn();
const mockClearFuzzyPayoff = vi.fn();

let mockProject: PrismProject | undefined;

vi.mock('@/composition/store', () => ({
  useStore: (selector: (s: unknown) => unknown) =>
    selector({
      prismProjects: mockProject ? [mockProject] : [],
      updateFuzzyPayoff: mockUpdateFuzzyPayoff,
      clearFuzzyPayoff: mockClearFuzzyPayoff,
    }),
}));

import { FuzzyPayoffTab } from '../FuzzyPayoffTab';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const BASE_PROJECT: PrismProject = {
  id: 'proj-fpom',
  portfolioId: 'demo',
  name: 'Robo-Picker',
  description: 'Test project',
  status: 'active',
  processVariant: 'full',
  trackType: 'commercial',
  gateNumber: 3,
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
  financials: {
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
    resourcesRemainingUnit: 'dollars',
    pv: 1904,
    ecv: 1000,
  },
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

const FIELDS = ['Pessimistic NPV ($)', 'Most-Likely NPV ($)', 'Optimistic NPV ($)'] as const;

/** Types the three NPVs. */
async function typeRange(user: ReturnType<typeof userEvent.setup>, ...npvs: [string, string, string]) {
  for (const [i, npv] of npvs.entries()) await user.type(screen.getByLabelText(FIELDS[i]!), npv);
}

describe('FuzzyPayoffTab', () => {
  beforeEach(() => {
    mockUpdateFuzzyPayoff.mockReset();
    mockClearFuzzyPayoff.mockReset();
    mockProject = { ...BASE_PROJECT, financials: { ...BASE_PROJECT.financials! } };
  });

  it('renders 3 NPV inputs', () => {
    render(<FuzzyPayoffTab projectId="proj-fpom" />);
    expect(screen.getByLabelText(/Pessimistic NPV/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Most-Likely NPV/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Optimistic NPV/)).toBeInTheDocument();
  });

  // A range of half and double the ECV counted its risk twice and always read "100% above $0".
  it('starts empty, whatever the ECV, and says nothing until three numbers are in', async () => {
    const user = userEvent.setup();
    render(<FuzzyPayoffTab projectId="proj-fpom" />);
    expect(screen.getByRole('heading', { level: 2, name: 'NPV Scenario Inputs' })).toBeInTheDocument();
    for (const name of FIELDS) expect(screen.getByLabelText(name)).toHaveValue('');
    const silent = () => {
      expect(screen.queryByText('Real Option Value (ROV)')).toBeNull();
      expect(screen.queryByRole('figure')).toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.getByRole('button', { name: /save/i })).toBeDisabled();
    };
    silent();

    await user.type(screen.getByLabelText(FIELDS[0]), '500');
    await user.type(screen.getByLabelText(FIELDS[1]), '1000');
    silent();

    await user.type(screen.getByLabelText(FIELDS[2]), '2000');
    expect(screen.getByText('Real Option Value (ROV)')).toBeInTheDocument();
    expect(screen.getByText('Success Factor')).toBeInTheDocument();
    expect(screen.getByText('Possibilistic Mean')).toBeInTheDocument();
  });

  it('Clear empties the fields and the stored range', async () => {
    const user = userEvent.setup();
    mockProject = { ...BASE_PROJECT, financials: { ...BASE_PROJECT.financials, fuzzyPayoff: { npvPessimistic: 1, npvMostLikely: 2, npvOptimistic: 3, computedAt: '2026-01-01T00:00:00Z' } } };
    render(<FuzzyPayoffTab projectId="proj-fpom" />);
    expect(screen.getByLabelText(FIELDS[1])).toHaveValue('2');

    await user.click(screen.getByRole('button', { name: 'Clear' }));

    expect(mockClearFuzzyPayoff).toHaveBeenCalledExactlyOnceWith('proj-fpom');
    for (const name of FIELDS) expect(screen.getByLabelText(name)).toHaveValue('');
  });

  it('shows uncertainty warning when success factor < 50%', () => {
    // Provide a pre-stored fuzzyPayoff where pessimistic and mostLikely are well
    // below zero — positiveAreaFraction will be < 0.5, triggering the warning.
    // pess=-3000, ml=-500, opt=500: zero line is at 75% of range, well past peak
    mockProject = {
      ...BASE_PROJECT,
      financials: {
        ...BASE_PROJECT.financials!,
        fuzzyPayoff: {
          npvPessimistic: -3000,
          npvMostLikely: -500,
          npvOptimistic: 500,
          computedAt: new Date().toISOString(),
        },
      },
    };

    render(<FuzzyPayoffTab projectId="proj-fpom" />);

    // Warning renders immediately because inputs are seeded from stored values
    expect(screen.getByText(/High uncertainty/)).toBeInTheDocument();
  });

  it('Save button calls updateFuzzyPayoff with correct projectId and values', async () => {
    const user = userEvent.setup();
    render(<FuzzyPayoffTab projectId="proj-fpom" />);
    await typeRange(user, '500', '1000', '2000');

    await user.click(screen.getByRole('button', { name: /save/i }));

    expect(mockUpdateFuzzyPayoff).toHaveBeenCalledOnce();
    expect(mockUpdateFuzzyPayoff).toHaveBeenCalledWith(
      'proj-fpom',
      expect.objectContaining({
        npvPessimistic: 500,
        npvMostLikely: 1000,
        npvOptimistic: 2000,
      }),
    );
  });

  it('Save button is disabled when inputs are invalid', async () => {
    const user = userEvent.setup();
    render(<FuzzyPayoffTab projectId="proj-fpom" />);

    // Make optimistic <= pessimistic (invalid ordering)
    await typeRange(user, '500', '1000', '100');

    // pessimistic=500 > optimistic=100 => invalid
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /save/i })).toBeDisabled();
    });
  });

  // B-03: each keystroke was parsed and reformatted, so "-" and "." were dropped.
  it('keeps a typed minus and decimal point, and saves them', async () => {
    const user = userEvent.setup();
    render(<FuzzyPayoffTab projectId="proj-fpom" />);
    const pessimistic = screen.getByLabelText(/Pessimistic NPV/);

    await typeRange(user, '-2500.5', '1000', '2000');
    await user.tab();
    expect(pessimistic).toHaveValue('-2,500.5');

    await user.click(screen.getByRole('button', { name: /save/i }));
    expect(mockUpdateFuzzyPayoff).toHaveBeenCalledWith('proj-fpom', expect.objectContaining({ npvPessimistic: -2500.5 }));
  });

  it('says what is wrong when the range is out of order', async () => {
    const user = userEvent.setup();
    render(<FuzzyPayoffTab projectId="proj-fpom" />);
    const optimistic = screen.getByLabelText(/Optimistic NPV/);
    await typeRange(user, '500', '1000', '100');

    expect(screen.getByRole('alert')).toHaveTextContent('Pessimistic must be below optimistic, with most likely between them.');
    expect(optimistic).toHaveAttribute('aria-invalid', 'true');
  });

  it('passes vitest-axe accessibility check', async () => {
    const { container } = render(<FuzzyPayoffTab projectId="proj-fpom" />);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
