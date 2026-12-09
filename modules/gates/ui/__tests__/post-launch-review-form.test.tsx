import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { PrismProject } from '@/modules/projects/model';

// Polyfill ResizeObserver — required by Radix UI Dialog in jsdom
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// ---------------------------------------------------------------------------
// Store mock
// ---------------------------------------------------------------------------

const mockAddPostLaunchReview = vi.fn();

let mockProject: PrismProject | undefined;

vi.mock('@/composition/store', () => ({
  useStore: (selector: (s: unknown) => unknown) =>
    selector({
      prismProjects: mockProject ? [mockProject] : [],
      addPostLaunchReview: mockAddPostLaunchReview,
    }),
}));

// Sonner toast — suppress in tests
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { PostLaunchReviewForm } from '../PostLaunchReviewForm';

// ---------------------------------------------------------------------------
// Fixture
// ---------------------------------------------------------------------------

const BASE_PROJECT: PrismProject = {
  id: 'proj-pl',
  portfolioId: 'demo',
  name: 'Robo-Picker',
  description: 'Test project',
  status: 'completed',
  processVariant: 'full',
  trackType: 'commercial',
  gateNumber: 5,
  stage: 'post-launch',
  innovationType: 'adjacent',
  trl: 9,
  sponsor: 'Test Sponsor',
  lead: 'Test Lead',
  teamMembers: [],
  stakeholders: [],
  prismEvaluations: [],
  gateDecisions: [],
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
    resourcesRemaining: 0,
    resourcesRemainingUnit: 'dollars',
    pv: 5000,
    ecv: 1200,
  },
};

function renderForm(open = true) {
  return render(
    <PostLaunchReviewForm
      projectId="proj-pl"
      open={open}
      onOpenChange={vi.fn()}
    />,
  );
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('PostLaunchReviewForm', () => {
  beforeEach(() => {
    mockAddPostLaunchReview.mockReset();
    mockProject = { ...BASE_PROJECT };
  });

  it('renders side-by-side projected and actual revenue inputs', () => {
    renderForm();
    // Revenue fieldset has two labels: Projected + Actual
    expect(screen.getByText(/Revenue — 12-month/)).toBeInTheDocument();
    // Multiple Projected/Actual labels appear across revenue, cost, and date fieldsets
    expect(screen.getAllByText(/^Projected$/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/^Actual$/).length).toBeGreaterThanOrEqual(2);
  });

  it('renders side-by-side projected and actual cost inputs', () => {
    renderForm();
    expect(screen.getByText(/Development Cost/)).toBeInTheDocument();
  });

  it('renders "Met financial objectives" radio group with Yes/No options', () => {
    renderForm();
    expect(screen.getByRole('radiogroup', { name: /met financial objectives/i })).toBeInTheDocument();
    // Both Yes/No options exist (may appear in multiple radio groups)
    const yesOptions = screen.getAllByRole('radio', { name: 'Yes' });
    const noOptions = screen.getAllByRole('radio', { name: 'No' });
    expect(yesOptions.length).toBeGreaterThanOrEqual(1);
    expect(noOptions.length).toBeGreaterThanOrEqual(1);
  });

  it('shows live variance cards when both projected and actual revenue are entered', async () => {
    const user = userEvent.setup();
    renderForm();

    // Revenue fieldset — get inputs by placeholder
    const projInputs = screen.getAllByPlaceholderText('0');
    // projInputs[0] = projected revenue, [1] = actual revenue
    await user.clear(projInputs[0]!);
    await user.type(projInputs[0]!, '1000000');
    await user.clear(projInputs[1]!);
    await user.type(projInputs[1]!, '1200000');

    await waitFor(() => {
      expect(screen.getByText('Revenue Variance')).toBeInTheDocument();
    });
  });

  it('Submit calls addPostLaunchReview with required fields', async () => {
    const user = userEvent.setup();
    renderForm();

    // Fill required fields: reviewedBy and reviewedAt are pre-populated (reviewedAt = today)
    // but reviewedBy may be empty if no localStorage value
    const reviewerInput = screen.getByLabelText(/Reviewer Name/);
    await user.clear(reviewerInput);
    await user.type(reviewerInput, 'Jane Reviewer');

    await user.click(screen.getByRole('button', { name: /submit review/i }));

    await waitFor(() => {
      expect(mockAddPostLaunchReview).toHaveBeenCalledOnce();
    });

    expect(mockAddPostLaunchReview).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: 'proj-pl',
        reviewedBy: 'Jane Reviewer',
        metFinancialObjectives: true,
      }),
    );
  });

  it('does not submit when reviewedBy is empty', async () => {
    const user = userEvent.setup();
    renderForm();

    const reviewerInput = screen.getByLabelText(/Reviewer Name/);
    await user.clear(reviewerInput);

    await user.click(screen.getByRole('button', { name: /submit review/i }));

    // Validation error shown, store not called
    await waitFor(() => {
      expect(screen.getByText(/Reviewer name is required/)).toBeInTheDocument();
    });
    expect(mockAddPostLaunchReview).not.toHaveBeenCalled();
  });

  it('passes vitest-axe accessibility check', async () => {
    const { container } = renderForm();
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
