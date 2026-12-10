import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// Mock next/dynamic to just render the component synchronously
vi.mock('next/dynamic', () => ({
  __esModule: true,
  default: () => {
    // For testing, return a placeholder component
    const Component = () => null;
    Component.displayName = 'DynamicMock';
    return Component;
  },
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/' }));

vi.mock('@/composition/store', () => ({
  useStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({
      prismProjects: [],
      prismIdeas: [],
      prismPortfolio: null,
      tourCompleted: true,
      gateReviews: [],
      isGateReviewsHydrated: true,
      loadGateReviews: () => Promise.resolve(),
    }),
}));

import { PrismDashboard } from '../PrismDashboard';

describe('PrismDashboard', () => {
  it('renders the KPI cards section', () => {
    render(<PrismDashboard />);

    // KPI card titles should render
    expect(screen.getByText('Active Projects')).toBeInTheDocument();
    expect(screen.getByText('Total Pipeline Value')).toBeInTheDocument();
    expect(screen.getByText('Average Ps (PRISM estimate)')).toBeInTheDocument();
    expect(screen.getByText('High Risk (Ps < 40%)')).toBeInTheDocument();
    expect(screen.getByText('Pending Ideas')).toBeInTheDocument();
  });

  it('renders chart card headers', () => {
    render(<PrismDashboard />);

    expect(screen.getByText('Stage Funnel')).toBeInTheDocument();
    expect(screen.getByText('Innovation Mix')).toBeInTheDocument();
    expect(screen.getByText('Portfolio Map')).toBeInTheDocument();
  });

  it('renders the gate monitor card, titled from its data (G-11)', () => {
    render(<PrismDashboard />);

    expect(screen.getByText('No project needs a gate review')).toBeInTheDocument();
    expect(screen.queryByText(/Something went wrong/)).not.toBeInTheDocument();
  });

  it('does not show demo banner when no portfolio', () => {
    render(<PrismDashboard />);

    expect(screen.queryByText(/sample data/i)).not.toBeInTheDocument();
  });
});
