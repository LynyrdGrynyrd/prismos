import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';

const DEMO_ID = 'demo-portfolio-cooper-2025';

// Default mock: demo portfolio loaded
vi.mock('@/store', () => ({
  useStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({ prismPortfolio: { id: DEMO_ID } }),
}));

import { DemoDataBanner } from '../DemoDataBanner';

describe('DemoDataBanner', () => {
  it('shows the demo data message when using demo portfolio', () => {
    render(<DemoDataBanner />);
    expect(screen.getByText(/sample data/i)).toBeInTheDocument();
  });

  it('shows Start Fresh and Import CSV or JSON buttons', () => {
    render(<DemoDataBanner />);
    expect(screen.getByText('Start Fresh')).toBeInTheDocument();
    expect(screen.getByText('Import CSV or JSON')).toBeInTheDocument();
  });

  it('has role="status" for accessibility', () => {
    render(<DemoDataBanner />);
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('passes vitest-axe WCAG AA audit', async () => {
    const { container } = render(<DemoDataBanner />);
    const results = await axe(container);
    // Same pattern as existing ScoreButtonGroup test
    expect(results).toHaveNoViolations();
  });
});
