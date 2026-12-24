import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';

// The charts that load later draw nothing here; each has its own tests.
vi.mock('next/dynamic', () => ({ default: () => () => null }));
vi.mock('@/modules/gates/ui/ValueRealizationDashboard', () => ({ ValueRealizationDashboard: () => null }));
vi.mock('@/modules/strategy/ui/OkrCoverage', () => ({ OkrCoverage: () => null }));

import { PortfolioPageContent } from '../portfolio-page-content';

const PANELS = [
  'Strategic Buckets',
  'OKR Coverage',
  'Portfolio Map',
  'Stage Funnel',
  'Innovation Mix',
  'Newness / Risk Matrix',
  'End Markets',
  'Risk Heat Map',
  'Product Roadmap Timeline',
];

describe('PortfolioPageContent', () => {
  beforeEach(() => {
    useStore.setState({ prismProjects: [], prismIdeas: [], gateReviews: [], isGateReviewsHydrated: true });
  });

  it('opens on the targets, then shows how the projects spread, keeping each card whole when printed', () => {
    render(<PortfolioPageContent />);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([...PANELS, 'Track Record']);
    for (const title of PANELS) {
      expect(screen.getByRole('heading', { level: 2, name: title }).parentElement, title).toHaveClass('break-inside-avoid');
    }
  });

  it('counts every type in the mix, a radical project with no bucket too, in shares that add to 100', () => {
    const types = ['incremental', 'incremental', 'adjacent', 'adjacent', 'adjacent', 'adjacent', 'transformational', 'radical'] as const;
    useStore.setState({ prismProjects: types.map((innovationType, i) => makeProject({ id: `p${i}`, innovationType })) });
    render(<PortfolioPageContent />);
    const mix = within(screen.getByRole('list', { name: 'Adjacent Leads: 4 of 8 Projects' })).getAllByRole('listitem');
    expect(mix.map((row) => row.textContent)).toEqual(['Incremental25%', 'Adjacent50%', 'Transformational13%', 'Radical12%']);
  });

  it('filters the spread by type, and never offers the hidden type of an AI-adoption project', async () => {
    const user = userEvent.setup();
    const tool = { ...makeProject({ id: 'ai', innovationType: 'radical' }), trackType: 'ai-adoption' as const, processVariant: 'rapid' as const };
    useStore.setState({ prismProjects: [makeProject({ id: 'a', innovationType: 'incremental' }), makeProject({ id: 'b', innovationType: 'adjacent' }), tool] });
    render(<PortfolioPageContent />);
    const chips = within(screen.getByRole('group', { name: 'Filter by innovation type' }));
    expect(chips.getAllByRole('button').map((chip) => chip.textContent)).toEqual(['All', 'Incremental', 'Adjacent']);

    expect(screen.getByRole('figure', { name: /^2 Active, / })).toBeInTheDocument();
    await user.click(chips.getByRole('button', { name: 'Incremental' }));
    const funnel = screen.getByRole('figure', { name: /^1 Active, in / });
    expect(funnel).not.toHaveTextContent('AI-adoption');
    expect(screen.getByRole('heading', { name: 'The One Project Is Incremental' })).toBeInTheDocument();
    // The tiles stay on the whole portfolio.
    expect(screen.getByText(/of 3 active projects have an ECV$/)).toBeInTheDocument();
  });
});
