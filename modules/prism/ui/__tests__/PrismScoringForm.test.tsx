import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { describe, expect, it, vi } from 'vitest';
import { PrismScoringForm } from '../PrismScoringForm';
import { PRISM_CRITERIA } from '@/modules/prism/model/prism-criteria';

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

function emptyCalculations() {
  return {
    mainScores: Object.fromEntries(PRISM_CRITERIA.map((c) => [c.id, 0])),
    scoredCriteria: 7,
    totalScore: 0,
    ps: 0,
    psModel: 'lookup' as const,
  };
}

const defaultProps = {
  raterName: 'Ana',
  calculations: emptyCalculations(),
  scores: {} as Record<string, number | null>,
  onScoreChange: vi.fn(),
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('PrismScoringForm', () => {
  it('renders all 7 criterion headers', () => {
    render(<PrismScoringForm {...defaultProps} />);

    for (const criterion of PRISM_CRITERIA) {
      expect(screen.getByText(criterion.name)).toBeInTheDocument();
    }
  });

  it('marks scores given on the earlier sub-factor wording, with the day it last changed', async () => {
    const { rerender, container } = render(<PrismScoringForm {...defaultProps} earlierWordingUpdatedAt="2026-08-12T10:00:00Z" />);
    expect(screen.getByText('Earlier wording')).toBeInTheDocument();
    expect(screen.getByText(/^Updated Aug 1[12], 2026$/)).toBeInTheDocument();
    expect(screen.getByText('Earlier wording').closest('p')).toBeNull();
    expect(await axe(container)).toHaveNoViolations();

    rerender(<PrismScoringForm {...defaultProps} />);
    expect(screen.queryByText('Earlier wording')).not.toBeInTheDocument();
  });

  it('renders the total PRISM score', () => {
    render(<PrismScoringForm {...defaultProps} />);
    expect(screen.getByText('Total PRISM Score')).toBeInTheDocument();
    // Total score "0.0" appears alongside the "/ 100" span
    expect(screen.getByText('/ 100')).toBeInTheDocument();
  });

  it('shows the scored count, and a dash for each unscored criterion, until 7 of 7', async () => {
    const { container } = render(<PrismScoringForm {...defaultProps} calculations={{ mainScores: { PA: 9, MA: 7, LMS: 4, LTS: 6 }, scoredCriteria: 4, totalScore: null, ps: null, psModel: 'lookup' }} />);

    expect(screen.getByText('4 of 7 scored')).toBeInTheDocument();
    expect(screen.queryByText('/ 100')).not.toBeInTheDocument();
    expect(screen.getByText('9.0')).toBeInTheDocument();
    expect(screen.getAllByText('—')).toHaveLength(3);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('first criterion is expanded by default with ScoreButtonGroup', () => {
    render(<PrismScoringForm {...defaultProps} />);

    // First criterion's sub-factors should be visible
    const firstCriterion = PRISM_CRITERIA[0]!;
    for (const sf of firstCriterion.subFactors) {
      expect(screen.getByText(sf.name)).toBeInTheDocument();
    }

    // One score toolbar per sub-factor
    expect(screen.getAllByRole('toolbar', { name: / score$/ })).toHaveLength(firstCriterion.subFactors.length);
  });

  it('shows each sub-factor\'s anchors in sentence case, with no tooltip repeating them', async () => {
    const { container } = render(<PrismScoringForm {...defaultProps} />);
    const sf = PRISM_CRITERIA[0]!.subFactors[0]!;

    expect(screen.getByText(sf.lowGuidance)).not.toHaveClass('uppercase');
    expect(screen.getByText(sf.highGuidance)).toHaveClass('text-right');
    expect(screen.getAllByText(sf.highGuidance)).toHaveLength(1);
    expect(container.querySelectorAll('[data-state]')).toHaveLength(0);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('uses ScoreButtonGroup (score buttons), NOT sliders', () => {
    render(<PrismScoringForm {...defaultProps} />);

    expect(screen.getAllByRole('button', { name: /^Score \d+ of 10$/ }).length).toBeGreaterThan(0);

    // Verify NO sliders exist
    const sliders = screen.queryAllByRole('slider');
    expect(sliders).toHaveLength(0);

    // Verify NO range inputs exist
    const container = screen.getByText('Total PRISM Score').closest('div')?.parentElement;
    if (container) {
      const rangeInputs = container.querySelectorAll('input[type="range"]');
      expect(rangeInputs).toHaveLength(0);
    }
  });

  it('calls onScoreChange when a button is clicked', async () => {
    const user = userEvent.setup();
    const onScoreChange = vi.fn();

    render(
      <PrismScoringForm
        {...defaultProps}
        onScoreChange={onScoreChange}
      />,
    );

    // Click score 7 on the first sub-factor's toolbar
    const firstSfLabel = `${PRISM_CRITERIA[0]!.subFactors[0]!.name} score`;
    const toolbar = screen.getByRole('toolbar', { name: firstSfLabel });
    const button7 = within(toolbar).getByRole('button', { name: 'Score 7 of 10' });

    await user.click(button7);

    expect(onScoreChange).toHaveBeenCalledWith(
      PRISM_CRITERIA[0]!.id,
      PRISM_CRITERIA[0]!.subFactors[0]!.id,
      7,
    );
  });

  it('expands collapsed criterion on header click', async () => {
    const user = userEvent.setup();
    render(<PrismScoringForm {...defaultProps} />);

    // Second criterion should be collapsed initially
    const secondCriterion = PRISM_CRITERIA[1]!;
    const secondSf = secondCriterion.subFactors[0]!;

    // Sub-factor should not be visible (collapsed)
    expect(screen.queryByRole('toolbar', { name: `${secondSf.name} score` })).not.toBeInTheDocument();

    // Click the header to expand
    const header = screen.getByText(secondCriterion.name);
    await user.click(header);

    // Now sub-factor should be visible
    expect(screen.getByRole('toolbar', { name: `${secondSf.name} score` })).toBeInTheDocument();
  });

  it('displays criterion weights as percentages', () => {
    render(<PrismScoringForm {...defaultProps} />);

    // PA weight = 2.8 → "Weight 28%"
    expect(screen.getByText('Weight 28%')).toBeInTheDocument();
  });

  it("names the other projects' scores and colors this project's bin", () => {
    const calculations = { ...emptyCalculations(), mainScores: { ...emptyCalculations().mainScores, PA: 7 } };
    render(
      <PrismScoringForm {...defaultProps} calculations={calculations} portfolioScores={{ PA: [3, 7.2, 6.8, 8] }} />,
    );
    const words = 'Other projects: 1 at 3, 2 at 7, 1 at 8';
    const histogram = screen.getByRole('img', { name: words });
    // Its name shows over it, the same words on hover, and as text in the open criterion.
    expect(screen.getByText('Other projects')).toBeInTheDocument();
    expect(histogram.querySelector('title')).toHaveTextContent(words);
    expect(screen.getByText(words, { selector: 'p' })).toBeInTheDocument();
    const fills = [...histogram.querySelectorAll('rect')].map((r) => r.getAttribute('fill'));
    expect(fills.filter((f) => f === 'var(--viz-emphasis)')).toHaveLength(1);
    expect(fills.filter((f) => f === 'var(--viz-context)')).toHaveLength(2);
  });

  it('passes vitest-axe WCAG AA audit', async () => {
    const { container } = render(<PrismScoringForm {...defaultProps} />);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
