import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// Each panel's content has its own tests; here only the panels matter.
vi.mock('next/dynamic', () => ({ default: () => () => null }));
vi.mock('@/modules/portfolio/ui/Phase2KpiCards', () => ({ Phase2KpiCards: () => null }));
vi.mock('@/modules/gates/ui/ValueRealizationDashboard', () => ({ ValueRealizationDashboard: () => null }));
vi.mock('@/modules/strategy/ui/OkrCoverage', () => ({ OkrCoverage: () => null }));
vi.mock('@/modules/portfolio/ui/PortfolioBubbleChart', () => ({ PortfolioBubbleChart: () => null }));

import { PortfolioPageContent } from '../portfolio-page-content';

describe('PortfolioPageContent', () => {
  it('keeps each chart card whole when printed (A-22)', () => {
    render(<PortfolioPageContent />);
    const titles = ['Strategic Buckets', 'End Markets', 'OKR Coverage', 'Product Roadmap Timeline', 'Newness / Risk Matrix', 'Portfolio Map'];
    for (const title of titles) {
      expect(screen.getByRole('heading', { level: 2, name: title }).parentElement, title).toHaveClass('break-inside-avoid');
    }
  });
});
