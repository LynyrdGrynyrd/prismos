import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PostLaunchReview } from '@/modules/gates/model';
import { ProbabilityCalculator } from '../ProbabilityCalculator';

describe("ProbabilityCalculator (Cooper's Tables 1 and 2)", () => {
  it('gives Pc for a Table 1 cell, and Pt and Pd from the four Table 2 scores', async () => {
    const user = userEvent.setup();
    const { container } = render(<ProbabilityCalculator />);

    const pc = screen.getByRole('region', { name: 'Pc, Table 1' });
    await user.click(within(pc).getByRole('radio', { name: 'Customer Energizer Product' }));
    await user.click(within(pc).getByRole('radio', { name: 'High Leverage, Familiar Area' }));
    expect(within(pc).getByText('88.5%')).toBeInTheDocument();

    const pt = screen.getByRole('region', { name: 'Pt, Table 2' });
    for (const factor of ['Technical "Gap"', 'Project Complexity', 'Technology Skill Base', 'Availability of People & Facilities']) {
      await user.click(within(within(pt).getByRole('toolbar', { name: factor })).getByRole('button', { name: 'Score 4 of 10' }));
    }
    // 9.0 x 4 + 5.5 = 41.5%; with Pv 80%, Pd = 0.415 / 0.8 = 51.9%.
    expect(within(pt).getByText('41.5%')).toBeInTheDocument();
    expect(within(pt).getByText('51.9%')).toBeInTheDocument();
    expect(within(pt).getByText('Straightforward technically')).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });

  // Cooper (2023), journal p.83: each section is headed by the table's printed title.
  it("heads each section with Cooper's printed table title", () => {
    render(<ProbabilityCalculator />);
    expect(within(screen.getByRole('region', { name: 'Pc, Table 1' })).getByText(
      'Table 1. Probability of Commercial Success Predicted by Two Factors - Assessed at the Beginning of Development.',
    )).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Pt, Table 2' })).getByText(
      'Table 2. Probability of Technical Success Predicted by Four Key Factors - Assessed at the Beginning of Development.',
    )).toBeInTheDocument();
  });
});

// Report 32: Pc is commercial success given technical success, so published success rates of
// launched products sit beside Table 1 as the outside view, with the portfolio's own count.
describe('Launched products that succeeded, beside Table 1', () => {
  const review = (projectId: string, met: boolean, reviewType: 'initial' | 'final' = 'final'): PostLaunchReview => ({
    id: `plr-${projectId}-${reviewType}`,
    projectId,
    reviewType,
    metFinancialObjectives: met,
    reviewedBy: 'Board',
    reviewedAt: '2026-09-01T00:00:00.000Z',
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
  });
  const project = (id: string, trackType: 'commercial' | 'ai-adoption' = 'commercial') => ({
    ...makeProject({ trackType, processVariant: trackType === 'ai-adoption' ? 'rapid' : 'full' }),
    id,
  });
  const referenceTable = () =>
    within(screen.getByRole('region', { name: 'Pc, Table 1' })).getByRole('table', { name: 'Launched products that succeeded' });
  const rowText = (name: string) => within(referenceTable()).getByRole('rowheader', { name }).closest('tr')?.textContent;

  beforeEach(() => {
    useStore.setState({ isHydrated: true, prismProjects: [], postLaunchReviews: [], isPostLaunchReviewsHydrated: true });
  });

  it('lists the published rates with their sources, above the choices, and chooses nothing', async () => {
    const { container } = render(<ProbabilityCalculator />);

    expect(rowText('PDMA 2012, all industries')).toBe('PDMA 2012, all industries61%Markham & Lee (2013)');
    expect(rowText('PDMA 2012, chemicals')).toBe('PDMA 2012, chemicals56%Lee & Markham (2016), via Rutkowski (2022)');
    expect(rowText('PDMA 2012, other materials')).toBe('PDMA 2012, other materials61%Lee & Markham (2016), via Rutkowski (2022)');

    const pc = screen.getByRole('region', { name: 'Pc, Table 1' });
    const radios = within(pc).getAllByRole('radio');
    expect(referenceTable().compareDocumentPosition(radios[0]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // No prefill: the rates set no choice and no Pc.
    expect(radios.every((radio) => radio.getAttribute('aria-checked') === 'false')).toBe(true);
    expect(within(pc).getByText('Pc').closest('p')).toHaveTextContent('Pc —');

    expect(await axe(container)).toHaveNoViolations();
  });

  it("counts this portfolio's launched product projects by their Final post-launch review", () => {
    useStore.setState({
      prismProjects: [project('a'), project('b'), project('c'), project('ai', 'ai-adoption')],
      postLaunchReviews: [review('a', true), review('b', false), review('c', true, 'initial'), review('ai', true)],
    });
    render(<ProbabilityCalculator />);
    expect(rowText('This portfolio')).toBe('This portfolio1 of 2Final post-launch reviews');
  });

  it.each([
    [29, 'This portfolio17 of 29Final post-launch reviews'],
    [30, 'This portfolio18 of 30 (60%)Final post-launch reviews'],
  ])('adds the percent from 30 resolved projects (%i resolved)', (resolved, shown) => {
    const ids = Array.from({ length: resolved }, (_, i) => `p${i}`);
    useStore.setState({
      prismProjects: ids.map((id) => project(id)),
      postLaunchReviews: ids.map((id, i) => review(id, i < (resolved === 30 ? 18 : 17))),
    });
    render(<ProbabilityCalculator />);
    expect(rowText('This portfolio')).toBe(shown);
  });

  // The published rows are not Cooper's: they sit above his table's title, not under it.
  it("puts the rates above Table 1's title", () => {
    render(<ProbabilityCalculator />);
    const title = within(screen.getByRole('region', { name: 'Pc, Table 1' })).getByText(/^Table 1\. Probability of Commercial Success/);
    expect(referenceTable().compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows no count with no Final review, or before the reviews have loaded', () => {
    useStore.setState({ prismProjects: [project('a')], postLaunchReviews: [review('a', true, 'initial')] });
    const { unmount } = render(<ProbabilityCalculator />);
    expect(rowText('This portfolio')).toBe('This portfolio—Final post-launch reviews');
    unmount();

    const load = vi.fn(() => new Promise<void>(() => {}));
    useStore.setState({ postLaunchReviews: [review('a', true)], isPostLaunchReviewsHydrated: false, loadPostLaunchReviews: load });
    render(<ProbabilityCalculator />);
    expect(rowText('This portfolio')).toBe('This portfolio—Final post-launch reviews');
    expect(load).toHaveBeenCalled();
  });

  // The calculator page renders before the store loads, and the store's data layer is set up
  // after a child's first effect: asking for the reviews then failed and showed no count.
  it('asks for the reviews only once the store has loaded', () => {
    const load = vi.fn(() => new Promise<void>(() => {}));
    useStore.setState({ isHydrated: false, isPostLaunchReviewsHydrated: false, loadPostLaunchReviews: load });
    render(<ProbabilityCalculator />);
    expect(load).not.toHaveBeenCalled();
    expect(rowText('This portfolio')).toBe('This portfolio—Final post-launch reviews');

    act(() => useStore.setState({ isHydrated: true }));
    expect(load).toHaveBeenCalledTimes(1);
  });
});
