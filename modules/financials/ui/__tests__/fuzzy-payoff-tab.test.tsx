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

  it('pre-populates from ECV when no existing fuzzyPayoff data', () => {
    // ECV = 1000, so pessimistic = 500, mostLikely = 1000, optimistic = 2000
    render(<FuzzyPayoffTab projectId="proj-fpom" />);
    // B-28: no "Pre-populated from ECV … Adjust as needed." helper text; B-19: a section title.
    expect(screen.queryByText(/Pre-populated from ECV/)).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: 'NPV Scenario Inputs' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Pessimistic NPV/)).toHaveValue('500');
    expect(screen.getByLabelText(/Most-Likely NPV/)).toHaveValue('1,000');
    expect(screen.getByLabelText(/Optimistic NPV/)).toHaveValue('2,000');
  });

  it('shows result cards after valid inputs are present', () => {
    render(<FuzzyPayoffTab projectId="proj-fpom" />);
    // With valid defaults (pess=500, ml=1000, opt=2000), results render immediately
    expect(screen.getByText('Real Option Value (ROV)')).toBeInTheDocument();
    expect(screen.getByText('Success Factor')).toBeInTheDocument();
    expect(screen.getByText('Possibilistic Mean')).toBeInTheDocument();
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
    const optInput = screen.getByLabelText(/Optimistic NPV/);
    await user.clear(optInput);
    await user.type(optInput, '100');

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

    await user.clear(pessimistic);
    await user.type(pessimistic, '-2500.5');
    await user.tab();
    expect(pessimistic).toHaveValue('-2,500.5');

    await user.click(screen.getByRole('button', { name: /save/i }));
    expect(mockUpdateFuzzyPayoff).toHaveBeenCalledWith('proj-fpom', expect.objectContaining({ npvPessimistic: -2500.5 }));
  });

  it('orders the suggested range when the ECV is negative, in whole dollars', () => {
    mockProject = { ...BASE_PROJECT, financials: { ...BASE_PROJECT.financials!, ecv: -807_099.123 } };
    render(<FuzzyPayoffTab projectId="proj-fpom" />);

    expect(screen.getByLabelText(/Pessimistic NPV/)).toHaveValue('-1,614,198');
    expect(screen.getByLabelText(/Most-Likely NPV/)).toHaveValue('-807,099');
    expect(screen.getByLabelText(/Optimistic NPV/)).toHaveValue('-403,550');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('opens with empty fields and no error when there is no ECV (Gate 1)', () => {
    mockProject = { ...BASE_PROJECT, gateNumber: 1, financials: { ...BASE_PROJECT.financials!, ecv: null } };
    render(<FuzzyPayoffTab projectId="proj-fpom" />);

    expect(screen.getByLabelText(/Pessimistic NPV/)).toHaveValue('');
    expect(screen.getByLabelText(/Optimistic NPV/)).toHaveValue('');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /save/i })).toBeDisabled();
  });

  it('says what is wrong when the range is out of order', async () => {
    const user = userEvent.setup();
    render(<FuzzyPayoffTab projectId="proj-fpom" />);
    const optimistic = screen.getByLabelText(/Optimistic NPV/);

    await user.clear(optimistic);
    await user.type(optimistic, '100');

    expect(screen.getByRole('alert')).toHaveTextContent('Pessimistic must be below optimistic, with most likely between them.');
    expect(optimistic).toHaveAttribute('aria-invalid', 'true');
  });

  it('passes vitest-axe accessibility check', async () => {
    const { container } = render(<FuzzyPayoffTab projectId="proj-fpom" />);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
