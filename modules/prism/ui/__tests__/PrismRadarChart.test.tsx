import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { axe } from 'vitest-axe';
import { describe, expect, it, vi } from 'vitest';
import type { PrismCalculations } from '@/modules/projects/model';

vi.mock('recharts', async () => {
  const React = await import('react');
  return {
    ResponsiveContainer: ({ children }: { children: ReactNode }) => React.createElement('div', null, children),
    RadarChart: ({ children }: { children: ReactNode }) => React.createElement('svg', { 'data-testid': 'radar' }, children),
    Radar: ({ stroke }: { stroke: string }) => React.createElement('g', { 'data-testid': 'shape', 'data-stroke': stroke }),
    PolarAngleAxis: () => null,
    PolarGrid: () => null,
    PolarRadiusAxis: () => null,
  };
});

import { PrismRadarChart } from '../PrismRadarChart';

function calc(mainScores: Record<string, number>): PrismCalculations {
  return { mainScores, scoredCriteria: 7, totalScore: 0, ps: 0, psModel: 'lookup' };
}

const MIXED = { PA: 8, MA: 6, LMS: 5, LTS: 5, CNL: 4, TF: 2, EF: 5.25 };

describe('PrismRadarChart', () => {
  it('plots nothing until all 7 criteria are scored, and says how many are', () => {
    render(<PrismRadarChart calculations={{ mainScores: { PA: 9, MA: 7, LMS: 4, LTS: 6 }, scoredCriteria: 4, totalScore: null, ps: null, psModel: 'lookup' }} collapsible={false} />);

    expect(screen.getByRole('heading', { name: '4 of 7 Criteria Scored' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /table/i })).not.toBeInTheDocument();
  });

  it('opens from the keyboard and states the score range in the title', async () => {
    const user = userEvent.setup();
    render(<PrismRadarChart calculations={calc(MIXED)} />);
    const toggle = screen.getByRole('button', { name: 'Criteria Radar' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('figure')).not.toBeInTheDocument();

    toggle.focus();
    await user.keyboard('{Enter}');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(
      screen.getByRole('heading', { name: 'Scores Range From 2.0 (Technical Feasibility) to 8.0 (Product Advantage)' }),
    ).toBeInTheDocument();
  });

  it('names a criterion only when it alone holds the low or high score', () => {
    const { rerender } = render(
      <PrismRadarChart collapsible={false} calculations={calc({ PA: 7, MA: 7, LMS: 3, LTS: 5, CNL: 5, TF: 5, EF: 5 })} />,
    );
    expect(
      screen.getByRole('heading', {
        name: 'Scores Range From 3.0 (Leverages Marketing Strengths) to 7.0',
      }),
    ).toBeInTheDocument();

    rerender(<PrismRadarChart collapsible={false} calculations={calc({ PA: 5, MA: 5, LMS: 5, LTS: 5, CNL: 5, TF: 5, EF: 5 })} />);
    expect(screen.getByRole('heading', { name: 'Every Criterion Scores 5.0' })).toBeInTheDocument();
  });

  it('draws the shape in a token color and shows the scores as a table', async () => {
    const user = userEvent.setup();
    render(<PrismRadarChart collapsible={false} calculations={calc(MIXED)} />);
    expect(screen.getByTestId('shape')).toHaveAttribute('data-stroke', 'var(--viz-emphasis)');

    await user.click(screen.getByRole('button', { name: 'Table' }));
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows).toHaveLength(8);
    expect(rows[0]).toHaveTextContent('CriterionScore');
    expect(rows[1]).toHaveTextContent('Product Advantage8.0');
    expect(rows[7]).toHaveTextContent('Environmental Factors5.3');
  });

  it('has no axe violations, closed or open', async () => {
    const user = userEvent.setup();
    const { container } = render(<PrismRadarChart calculations={calc(MIXED)} />);
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole('button', { name: 'Criteria Radar' }));
    expect(await axe(container)).toHaveNoViolations();
  });
});
