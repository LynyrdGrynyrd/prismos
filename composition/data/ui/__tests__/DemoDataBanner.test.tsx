import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';

const state = vi.hoisted(() => ({ portfolioId: 'demo-portfolio-cooper-2025' }));

// Default mock: demo portfolio loaded
vi.mock('@/composition/store', () => ({
  useStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({ prismPortfolio: { id: state.portfolioId } }),
}));

import { DemoDataBanner } from '../DemoDataBanner';

describe('DemoDataBanner', () => {
  beforeEach(() => {
    state.portfolioId = 'demo-portfolio-cooper-2025';
  });

  it.each([
    ['demo-portfolio-materials', 'Exploring sample data: Specialty Materials.'],
    ['demo-portfolio-cooper-2025', 'Exploring sample data: Cooper Case Studies.'],
  ])('names the sample set for %s', (portfolioId, message) => {
    state.portfolioId = portfolioId;
    render(<DemoDataBanner />);
    expect(screen.getByText(message)).toBeInTheDocument();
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
