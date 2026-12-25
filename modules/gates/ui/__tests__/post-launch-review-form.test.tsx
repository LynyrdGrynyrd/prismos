import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { useState } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { PrismProject } from '@/modules/projects/model';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import type { PostLaunchReview } from '@/modules/gates/model/post-launch-review';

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
const mockUpdatePostLaunchReview = vi.fn();

let mockProject: PrismProject | undefined;
let mockGateReviews: GateReviewRecord[] = [];

vi.mock('@/composition/store', () => ({
  useStore: (selector: (s: unknown) => unknown) =>
    selector({
      prismProjects: mockProject ? [mockProject] : [],
      gateReviews: mockGateReviews,
      addPostLaunchReview: mockAddPostLaunchReview,
      updatePostLaunchReview: mockUpdatePostLaunchReview,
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

const GATE_3_GO: GateReviewRecord = {
  id: 'gr-g3',
  projectId: 'proj-pl',
  gateNumber: 3,
  reviewDate: '2025-09-01',
  attendees: [],
  deliverables: [],
  decision: 'go',
  rationale: 'Investment Case approved',
  mustMeet: [],
  shouldMeet: [],
  snapshot: {
    gateNumber: 3,
    capturedAt: '2025-09-01T12:00:00Z',
    ecv: 1_500_000,
    formulaVariant: 'gate-specific',
    inputs: {
      payoff: 4_000_000,
      probabilityCommercialSuccess: 0.6,
      probabilityValidationSuccess: 0.8,
      probabilityDevelopmentSuccess: 0.7,
      probabilityFeasibilitySuccess: 0.8,
      commercializationCost: 300,
      validationCost: 200,
      devCost: 500,
      feasibilityCost: 100,
    },
    ps: null,
    prismScore: null,
    pi: null,
    resourcesRemaining: null,
  },
  createdAt: '2025-09-01T12:00:00Z',
  updatedAt: '2025-09-01T12:00:00Z',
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
    mockAddPostLaunchReview.mockReset().mockResolvedValue(true);
    mockUpdatePostLaunchReview.mockReset().mockResolvedValue(true);
    mockProject = { ...BASE_PROJECT };
    mockGateReviews = [];
  });

  it("dates the review today in the user's time zone: 8:30pm on Dec 10 in New York is Dec 10", () => {
    vi.stubEnv('TZ', 'America/New_York');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-11T01:30:00Z'));
    try {
      renderForm();
      expect(screen.getByLabelText(/Review Date/)).toHaveValue('2026-12-10');
    } finally {
      vi.useRealTimers();
      vi.unstubAllEnvs();
    }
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

  /** The live results, as "label text" with whether each reads as good news. */
  const against = async (fields: Record<string, string>) => {
    renderForm();
    for (const [id, value] of Object.entries(fields)) fireEvent.change(document.getElementById(id)!, { target: { value } });
    const list = await screen.findByRole('list', { name: 'Against the plan' });
    return within(list).getAllByRole('listitem').map((item) => {
      expect(item.querySelector('svg')).not.toBeNull();
      return [item.textContent, item.querySelector('.text-success') !== null];
    });
  };
  const PLAN = { projectedRevenue12m: '1000000', projectedTotalCost: '500000', targetLaunchDate: '2026-02-01' };

  it('shows less revenue, a cost overrun and a late launch as bad news, in words', async () => {
    expect(await against({ ...PLAN, actualRevenue12m: '800000', actualTotalCost: '600000', actualLaunchDate: '2026-02-06' })).toEqual([
      ['Revenue20.0% below plan', false],
      ['Development cost20.0% over plan', false],
      ['Launch date5 days late', false],
    ]);
  });

  it('shows more revenue, a saving and an early launch as good news', async () => {
    expect(await against({ ...PLAN, actualRevenue12m: '1200000', actualTotalCost: '450000', actualLaunchDate: '2026-01-27' })).toEqual([
      ['Revenue20.0% above plan', true],
      ['Development cost10.0% under plan', true],
      ['Launch date5 days early', true],
    ]);
  });

  it('refuses the year 27 a date field makes of "27", in each of its dates', async () => {
    const user = userEvent.setup();
    renderForm();
    const dates = [screen.getByLabelText('Target'), document.getElementById('actualLaunchDate')!, screen.getByLabelText(/Review Date/)];
    for (const date of dates) fireEvent.change(date, { target: { value: '0027-01-15' } });
    await user.click(screen.getByRole('button', { name: /submit review/i }));
    for (const date of dates) await waitFor(() => expect(date).toHaveAccessibleDescription('Enter a year from 2000 to 2099'));
    expect(mockAddPostLaunchReview).not.toHaveBeenCalled();
  });

  it('brings the first error into view and focuses it, a radio group too', async () => {
    const user = userEvent.setup();
    renderForm();
    await user.click(screen.getByRole('button', { name: /submit review/i }));
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Initial' })).toHaveFocus());
    expect(screen.getByRole('radiogroup', { name: 'Review type' })).toHaveAccessibleDescription('Choose a review type');
    for (const name of ['Review type', 'Met financial objectives']) {
      expect(screen.getByRole('radiogroup', { name })).toHaveAttribute('aria-required', 'true');
    }
    for (const name of [/Reviewer Name/, /Review Date/]) expect(screen.getByLabelText(name)).toHaveAttribute('aria-required', 'true');
  });

  it('corrects a recorded review, and clears a field that is emptied', async () => {
    const user = userEvent.setup();
    const recorded: PostLaunchReview = {
      id: 'plr-1', projectId: 'proj-pl', reviewType: 'final', metFinancialObjectives: true, actualRevenue12m: 1_200_000,
      lessonsLearned: 'Sample earlier.', reviewedBy: 'Jane Reviewer', reviewedAt: '2027-02-01',
      createdAt: '2027-02-01T00:00:00.000Z', updatedAt: '2027-02-01T00:00:00.000Z',
    };
    render(<PostLaunchReviewForm projectId="proj-pl" open onOpenChange={vi.fn()} review={recorded} />);
    expect(screen.getByRole('dialog', { name: 'Edit Final Post-Launch Review' })).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: 'Review type' })).toBeNull();
    expect(screen.getByLabelText('Actual', { selector: '#actualRevenue12m' })).toHaveValue('1,200,000');

    fireEvent.change(screen.getByLabelText('Lessons Learned'), { target: { value: 'Sample two months earlier.' } });
    await user.clear(screen.getByLabelText('Actual', { selector: '#actualRevenue12m' }));
    await user.click(screen.getByRole('button', { name: 'Save Review' }));

    await waitFor(() => expect(mockUpdatePostLaunchReview).toHaveBeenCalledOnce());
    const [id, patch] = mockUpdatePostLaunchReview.mock.calls[0]!;
    expect(id).toBe('plr-1');
    // Only what was changed here, so a correction made elsewhere since the form opened stays.
    expect(patch).toStrictEqual({ lessonsLearned: 'Sample two months earlier.', actualRevenue12m: undefined });
    expect(mockAddPostLaunchReview).not.toHaveBeenCalled();
  });

  it('Submit calls addPostLaunchReview with required fields', async () => {
    const user = userEvent.setup();
    renderForm();

    // Fill required fields: reviewedBy and reviewedAt are pre-populated (reviewedAt = today)
    // but reviewedBy may be empty if no localStorage value
    const reviewerInput = screen.getByLabelText(/Reviewer Name/);
    await user.clear(reviewerInput);
    await user.type(reviewerInput, 'Jane Reviewer');
    await user.click(screen.getByRole('radio', { name: 'Final' }));
    await user.click(within(screen.getByRole('radiogroup', { name: /met financial objectives/i })).getByRole('radio', { name: 'Yes' }));
    await user.type(screen.getByLabelText('Actual', { selector: '#actualLaunchDate' }), '2026-02-03');

    await user.click(screen.getByRole('button', { name: /submit review/i }));

    await waitFor(() => {
      expect(mockAddPostLaunchReview).toHaveBeenCalledOnce();
    });

    expect(mockAddPostLaunchReview).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: 'proj-pl',
        reviewType: 'final',
        reviewedBy: 'Jane Reviewer',
        metFinancialObjectives: true,
        actualLaunchDate: '2026-02-03',
      }),
    );
  });

  it('chooses no review type and no Met answer, and will not submit until both are chosen', async () => {
    const user = userEvent.setup();
    const { baseElement } = renderForm();
    await user.type(screen.getByLabelText(/Reviewer Name/), 'Jane Reviewer');

    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: /submit review/i }));

    expect(await screen.findByText('Choose a review type')).toBeInTheDocument();
    expect(screen.getByText('Choose yes or no')).toBeInTheDocument();
    expect(mockAddPostLaunchReview).not.toHaveBeenCalled();
    expect(await axe(baseElement)).toHaveNoViolations();
  });

  it('starts the gate-approved ECV at the Gate 3 Go, not today\'s ECV', async () => {
    mockGateReviews = [GATE_3_GO];
    const user = userEvent.setup();
    renderForm();

    expect(screen.getByLabelText(/Gate-Approved ECV/)).toHaveValue('1,500,000');
    await user.type(screen.getByLabelText(/Reviewer Name/), 'Jane Reviewer');
    await user.click(screen.getByRole('radio', { name: 'Initial' }));
    await user.click(within(screen.getByRole('radiogroup', { name: /met financial objectives/i })).getByRole('radio', { name: 'No' }));
    await user.click(screen.getByRole('button', { name: /submit review/i }));

    await waitFor(() => expect(mockAddPostLaunchReview).toHaveBeenCalledOnce());
    expect(mockAddPostLaunchReview).toHaveBeenCalledWith(
      expect.objectContaining({ reviewType: 'initial', metFinancialObjectives: false, gateApprovedEcv: 1_500_000, gateApprovedAt: 3 }),
    );
  });

  it('leaves the gate-approved ECV empty without a Go', () => {
    renderForm();
    expect(screen.getByLabelText(/Gate-Approved ECV/)).toHaveValue('');
  });

  // Owner, 2026-12-15: the dollar fields were plain number boxes, with no thousands separators.
  it('shows dollar amounts with grouped digits and saves them as numbers', async () => {
    const user = userEvent.setup();
    renderForm();
    const projected = screen.getByLabelText('Projected', { selector: '#projectedRevenue12m' });
    await user.type(projected, '2500000');
    await user.tab();
    expect(projected).toHaveValue('2,500,000');
    await user.type(screen.getByLabelText('Actual', { selector: '#actualRevenue12m' }), '1,800,000');

    await user.type(screen.getByLabelText(/Reviewer Name/), 'Jane Reviewer');
    await user.click(screen.getByRole('radio', { name: 'Initial' }));
    await user.click(within(screen.getByRole('radiogroup', { name: /met financial objectives/i })).getByRole('radio', { name: 'No' }));
    await user.click(screen.getByRole('button', { name: /submit review/i }));

    await waitFor(() => expect(mockAddPostLaunchReview).toHaveBeenCalledOnce());
    expect(mockAddPostLaunchReview).toHaveBeenCalledWith(
      expect.objectContaining({ projectedRevenue12m: 2_500_000, actualRevenue12m: 1_800_000 }),
    );
  });

  it("starts from the project's target launch date and planned development cost", () => {
    mockProject = { ...BASE_PROJECT, targetLaunchDate: '2026-01-15' };
    renderForm();

    expect(screen.getByLabelText('Target', { selector: '#targetLaunchDate' })).toHaveValue('2026-01-15');
    expect(screen.getByLabelText('Projected', { selector: '#projectedTotalCost' })).toHaveValue('500');
  });

  it('starts a new review when opened again after a submit', async () => {
    const user = userEvent.setup();
    const { rerender } = renderForm();
    await user.type(screen.getByLabelText(/Reviewer Name/), 'Jane Reviewer');
    await user.click(screen.getByRole('radio', { name: 'Initial' }));
    await user.click(within(screen.getByRole('radiogroup', { name: /met financial objectives/i })).getByRole('radio', { name: 'Yes' }));
    await user.click(screen.getByRole('button', { name: /submit review/i }));
    await waitFor(() => expect(mockAddPostLaunchReview).toHaveBeenCalledOnce());

    rerender(<PostLaunchReviewForm projectId="proj-pl" open={false} onOpenChange={vi.fn()} />);
    rerender(<PostLaunchReviewForm projectId="proj-pl" open onOpenChange={vi.fn()} />);

    expect(screen.getByRole('button', { name: /submit review/i })).toBeEnabled();
    expect(screen.getByRole('radio', { name: 'Initial' })).not.toBeChecked();
  });

  it('offers the last reviewer and today on the next opening', async () => {
    window.localStorage.removeItem('prismos-reviewer-name');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-10T15:00:00'));
    try {
      const user = userEvent.setup();
      const { rerender } = renderForm();
      await user.type(screen.getByLabelText(/Reviewer Name/), 'Jane Reviewer');
      await user.click(screen.getByRole('radio', { name: 'Initial' }));
      await user.click(within(screen.getByRole('radiogroup', { name: /met financial objectives/i })).getByRole('radio', { name: 'Yes' }));
      await user.click(screen.getByRole('button', { name: /submit review/i }));
      await waitFor(() => expect(mockAddPostLaunchReview).toHaveBeenCalledOnce());

      rerender(<PostLaunchReviewForm projectId="proj-pl" open={false} onOpenChange={vi.fn()} />);
      vi.setSystemTime(new Date('2026-12-11T09:00:00'));
      rerender(<PostLaunchReviewForm projectId="proj-pl" open onOpenChange={vi.fn()} />);

      expect(screen.getByLabelText(/Reviewer Name/)).toHaveValue('Jane Reviewer');
      expect(screen.getByLabelText(/Review Date/)).toHaveValue('2026-12-11');
    } finally {
      vi.useRealTimers();
      window.localStorage.removeItem('prismos-reviewer-name');
    }
  });

  it('records one review when Submit is clicked twice', async () => {
    const user = userEvent.setup();
    renderForm();
    await user.type(screen.getByLabelText(/Reviewer Name/), 'Jane Reviewer');
    await user.click(screen.getByRole('radio', { name: 'Initial' }));
    await user.click(within(screen.getByRole('radiogroup', { name: /met financial objectives/i })).getByRole('radio', { name: 'Yes' }));

    await user.dblClick(screen.getByRole('button', { name: /submit review/i }));

    await waitFor(() => expect(mockAddPostLaunchReview).toHaveBeenCalled());
    expect(mockAddPostLaunchReview).toHaveBeenCalledOnce();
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

  it('says the review date is required when it is cleared, in the theme\'s error color', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText(/Reviewer Name/), 'Jane Reviewer');
    fireEvent.change(screen.getByLabelText(/Review Date/), { target: { value: '' } });
    await user.click(screen.getByRole('button', { name: /submit review/i }));

    const error = await screen.findByText('Review date is required');
    expect(error).toHaveAttribute('role', 'alert');
    expect(screen.getByLabelText(/Review Date/)).toHaveAccessibleDescription('Review date is required');
    // The token has a dark variant; a hard-coded red does not.
    expect(error).toHaveClass('text-destructive');
    expect(mockAddPostLaunchReview).not.toHaveBeenCalled();
  });

  it('passes vitest-axe accessibility check', async () => {
    const { container } = renderForm();
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});

describe('PostLaunchReviewForm eco-design check', () => {
  beforeEach(() => {
    mockAddPostLaunchReview.mockReset().mockResolvedValue(true);
    mockProject = { ...BASE_PROJECT };
    mockGateReviews = [];
  });

  const group = (name: string) => screen.getByRole('radiogroup', { name });
  async function submit(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText(/Reviewer Name/), 'Jane Reviewer');
    await user.click(screen.getByRole('radio', { name: 'Initial' }));
    await user.click(within(group('Met financial objectives')).getByRole('radio', { name: 'Yes' }));
    await user.click(screen.getByRole('button', { name: /submit review/i }));
    await waitFor(() => expect(mockAddPostLaunchReview).toHaveBeenCalledOnce());
    return mockAddPostLaunchReview.mock.calls[0]![0];
  }

  it('asks about the launch and after, and records the answers given', async () => {
    const user = userEvent.setup();
    renderForm();
    expect(within(screen.getByRole('group', { name: 'Eco-design' })).getAllByRole('radiogroup')).toHaveLength(7);
    await user.click(within(group('Actual environmental impact compared with expectations')).getByRole('radio', { name: 'No' }));
    await user.type(screen.getByLabelText('Actual environmental impact compared with expectations note'), 'No field data yet');
    expect((await submit(user)).ecoCheck).toEqual([{ item: 'actual-impact', answer: 'no', note: 'No field data yet' }]);
  });

  it('stores no eco-design check when nothing is answered', async () => {
    renderForm();
    expect(await submit(userEvent.setup())).not.toHaveProperty('ecoCheck');
  });

  it('drops the answers when the form is cancelled', async () => {
    const user = userEvent.setup();
    renderForm();
    const yes = within(group('Environmental impact tracked')).getByRole('radio', { name: 'Yes' });
    await user.click(yes);
    expect(yes).toHaveAttribute('aria-checked', 'true');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Discard' }));
    expect(within(group('Environmental impact tracked')).getByRole('radio', { name: 'Yes' })).toHaveAttribute('aria-checked', 'false');
  });

  it('returns focus to the button that opened it when it closes', async () => {
    const user = userEvent.setup();
    function Opener() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>Complete Post-Launch Review</button>
          <PostLaunchReviewForm projectId="proj-pl" open={open} onOpenChange={setOpen} />
        </>
      );
    }
    render(<Opener />);
    const opener = screen.getByRole('button', { name: 'Complete Post-Launch Review' });

    await user.click(opener);
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(opener).toHaveFocus());
  });

  // A Final review removes the banner that opened the form, and focus fell to <body>.
  it('focuses the page heading when the button that opened it is gone', async () => {
    const user = userEvent.setup();
    function Opener() {
      const [open, setOpen] = useState(false);
      const [due, setDue] = useState(true);
      return (
        <>
          <h1>Robo-Picker</h1>
          {due && <button type="button" onClick={() => setOpen(true)}>Complete Post-Launch Review</button>}
          <PostLaunchReviewForm
            projectId="proj-pl"
            open={open}
            onOpenChange={(next) => {
              if (!next) setDue(false);
              setOpen(next);
            }}
          />
        </>
      );
    }
    render(<Opener />);

    await user.click(screen.getByRole('button', { name: 'Complete Post-Launch Review' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Robo-Picker' })).toHaveFocus());
  });

  describe('a draft is not lost by accident', () => {
    // Radix listens once the dialog has mounted, and dismisses on the click that follows.
    const clickOutside = async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
      fireEvent.pointerDown(document.body, { button: 0 });
      fireEvent.click(document.body);
      await new Promise((resolve) => setTimeout(resolve, 0));
    };
    function Opener() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>Complete Post-Launch Review</button>
          <PostLaunchReviewForm projectId="proj-pl" open={open} onOpenChange={setOpen} />
        </>
      );
    }

    it('stays open on a click outside, and asks before Escape throws the draft away', async () => {
      const user = userEvent.setup();
      render(<Opener />);
      await user.click(screen.getByRole('button', { name: 'Complete Post-Launch Review' }));
      await user.type(await screen.findByLabelText('Lessons Learned'), 'Qualify the second source sooner.');

      await clickOutside();
      expect(screen.getByRole('dialog', { name: 'Post-Launch Review' })).toBeInTheDocument();

      await user.keyboard('{Escape}');
      const confirm = await screen.findByRole('alertdialog', { name: 'Discard this post-launch review?' });
      await user.click(within(confirm).getByRole('button', { name: 'Keep editing' }));
      expect(screen.getByLabelText('Lessons Learned')).toHaveValue('Qualify the second source sooner.');

      await user.click(screen.getByRole('button', { name: 'Cancel' }));
      await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Discard' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });

    it('closes at once when nothing was entered', async () => {
      const user = userEvent.setup();
      render(<Opener />);
      await user.click(screen.getByRole('button', { name: 'Complete Post-Launch Review' }));
      await screen.findByRole('dialog');
      await user.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });
  });

  it('chooses the review type on the first arrow from the radio focused as it opens', async () => {
    const user = userEvent.setup();
    render(<PostLaunchReviewForm projectId="proj-pl" open onOpenChange={vi.fn()} />);
    const initial = screen.getByRole('radio', { name: 'Initial' });
    await waitFor(() => expect(initial).toHaveFocus());

    await user.keyboard('{ArrowRight}');
    const final = screen.getByRole('radio', { name: 'Final' });
    expect(final).toHaveFocus();
    expect(final).toHaveAttribute('aria-checked', 'true');
    await user.keyboard('{ArrowLeft}');
    expect(initial).toHaveAttribute('aria-checked', 'true');
  });
});
