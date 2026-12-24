import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { PrismDashboard } from '../PrismDashboard';

describe('PrismDashboard', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-24T12:00:00') });
    useStore.setState({ prismProjects: [], prismIdeas: [], gateReviews: [], isGateReviewsHydrated: true, scorecards: [] });
  });
  afterEach(() => vi.useRealTimers());

  it('says what needs a decision: the counts, the gate monitor, the coming reviews and the top risks', () => {
    const risk = { id: 'r1', title: 'Feedstock price spike', category: 'market' as const, likelihood: 'high' as const, impact: 'high' as const, status: 'open' as const, createdAt: '2026-12-01T00:00:00.000Z' };
    useStore.setState({
      prismProjects: [
        makeProject({ id: 'late', name: 'Late', stage: 'development', projectedGateDates: { '4': '2026-11-30' } }),
        makeProject({ id: 'soon', name: 'Soon', stage: 'development', nextGateDate: '2027-01-05', risks: [risk] }),
        makeProject({ id: 'far', name: 'Far', stage: 'development', nextGateDate: '2027-06-01' }),
      ],
    });
    render(<PrismDashboard />);

    expect(screen.getByRole('link', { name: /^Active Projects/ })).toHaveTextContent('3');
    const toReview = screen.getByRole('list', { name: 'Projects to review' });
    expect(within(toReview).getByRole('link', { name: 'Late' })).toBeInTheDocument();
    expect(within(toReview).getByRole('button', { name: 'Record decision for Late' })).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: '1 gate review in the next 30 days' })).toBeInTheDocument();
    const upcoming = within(screen.getByRole('list', { name: 'Upcoming gate reviews' })).getAllByRole('listitem');
    expect(upcoming.map((item) => item.textContent)).toEqual(['SoonGate 4 · Jan 5, 2027']);
    expect(within(screen.getByRole('list', { name: 'Top risks' })).getByText('Feedstock price spike')).toBeInTheDocument();
  });

  it('leaves the mix to the Portfolio page: no chart, no portfolio averages', () => {
    render(<PrismDashboard />);
    expect(screen.queryByRole('figure')).toBeNull();
    for (const title of ['Portfolio Map', 'Stage Funnel', 'Innovation Mix', 'Total Pipeline Value', 'Average Ps (PRISM estimate)']) {
      expect(screen.queryByText(title), title).toBeNull();
    }
  });

  it('says so when nothing needs a decision', () => {
    render(<PrismDashboard />);
    expect(screen.getByRole('heading', { name: 'No project needs a gate review' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'No gate reviews in the next 30 days' })).toBeInTheDocument();
    expect(screen.getByText('No open risks.')).toBeInTheDocument();
    expect(screen.queryByText(/Something went wrong/)).not.toBeInTheDocument();
  });
});
