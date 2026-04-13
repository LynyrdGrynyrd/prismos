import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockReplaceSharedData } = vi.hoisted(() => ({
  mockReplaceSharedData: vi.fn(),
}));

vi.mock('@/store', () => ({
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

vi.mock('@/lib/shared-data-client', () => ({
  makeEmptyPortfolio: vi.fn(() => ({ id: 'empty' })),
  replaceSharedDataInCurrentMode: mockReplaceSharedData,
}));

vi.mock('@/store/dal-provider', () => ({
  isDbModeEnabled: vi.fn(() => true),
}));

import { DemoDataBanner } from '../DemoDataBanner';

describe('DemoDataBanner in DB mode', () => {
  beforeEach(() => {
    mockReplaceSharedData.mockReset();
  });

  it('uses DAL-backed replacement for Start Fresh', async () => {
    const reload = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { reload },
    });

    const user = userEvent.setup();
    render(<DemoDataBanner />);

    await user.click(screen.getByText('Start Fresh'));

    expect(mockReplaceSharedData).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenCalled();
  });
});
