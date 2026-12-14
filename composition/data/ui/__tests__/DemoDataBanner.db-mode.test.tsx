import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockReplaceAll, state } = vi.hoisted(() => ({
  mockReplaceAll: vi.fn(),
  state: {
    prismPortfolio: { id: 'demo-portfolio-cooper-2025' },
    viewerRole: 'director',
    portfolioSettings: {
      defaultDiscountRate: 0.05,
      npviLookbackYears: 5,
      psModel: { type: 'lookup' },
      strategicBuckets: [],
      gateTemplates: {},
    },
    prismProjects: [],
    prismIdeas: [],
    gateReviews: [],
    postLaunchReviews: [],
    scenarios: [],
    objectives: [],
    scorecards: [],
    loadPrismData: vi.fn(),
    loadPortfolioSettings: vi.fn(),
    loadGateReviews: vi.fn(),
    loadScenarios: vi.fn(),
    loadPostLaunchReviews: vi.fn(),
    loadObjectives: vi.fn(),
    loadScorecards: vi.fn(),
  },
}));

vi.mock('@/composition/store', () => ({
  useStore: Object.assign((selector: (s: typeof state) => unknown) => selector(state), { getState: () => state, setState: vi.fn() }),
}));

vi.mock('@/composition/data/replace-all', () => ({
  replaceAll: mockReplaceAll,
}));

import { DemoDataBanner } from '../DemoDataBanner';

describe('DemoDataBanner Start Fresh', () => {
  beforeEach(() => {
    mockReplaceAll.mockReset();
  });

  it('replaces shared data after the confirm and reloads the store, not the page', async () => {
    const reload = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { reload },
    });

    const user = userEvent.setup();
    render(<DemoDataBanner />);

    await user.click(screen.getByText('Start Fresh'));
    expect(mockReplaceAll).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Start fresh' }));

    expect(mockReplaceAll).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ projects: [] }), {
      forgetBrowserData: true,
    });
    await waitFor(() => expect(state.loadPrismData).toHaveBeenCalled());
    expect(reload).not.toHaveBeenCalled();
  });
});
