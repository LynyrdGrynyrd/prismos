import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockReplaceAll } = vi.hoisted(() => ({
  mockReplaceAll: vi.fn(),
}));

vi.mock('@/composition/store', () => ({
  useStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({
      prismPortfolio: { id: 'demo-portfolio-cooper-2025' },
      portfolioSettings: {
        defaultDiscountRate: 0.05,
        npviLookbackYears: 5,
        psModel: { type: 'lookup' },
        strategicBuckets: [],
        gateTemplates: {},
      },
    }),
}));

vi.mock('@/composition/data/replace-all', () => ({
  replaceAll: mockReplaceAll,
}));

import { DemoDataBanner } from '../DemoDataBanner';

describe('DemoDataBanner Start Fresh', () => {
  beforeEach(() => {
    mockReplaceAll.mockReset();
  });

  it('replaces shared data and reloads the page', async () => {
    const reload = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { reload },
    });

    const user = userEvent.setup();
    render(<DemoDataBanner />);

    await user.click(screen.getByText('Start Fresh'));

    expect(mockReplaceAll).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ projects: [] }), {
      forgetBrowserData: true,
    });
    expect(reload).toHaveBeenCalled();
  });
});
