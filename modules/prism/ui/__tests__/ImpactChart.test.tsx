import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { axe } from 'vitest-axe';
import { describe, expect, it, vi } from 'vitest';
import type { PrismCalculations } from '@/modules/projects/model';

// Each bar prints its name, impact and fill, in order.
vi.mock('recharts', async () => {
  const React = await import('react');
  return {
    ResponsiveContainer: ({ children }: { children: ReactNode }) => React.createElement('div', null, children),
    BarChart: ({ data, children }: { data: { name: string; impact: number; fill: string }[]; children: ReactNode }) =>
      React.createElement('div', null, React.createElement('ol', { 'aria-label': 'bars' },
        data.map((d) => React.createElement('li', { key: d.name, 'data-fill': d.fill }, `${d.name}|${d.impact}`))), children),
    Bar: ({ children }: { children: ReactNode }) => React.createElement('div', null, children),
    Cell: () => null,
    LabelList: () => null,
    ReferenceLine: () => null,
    Tooltip: () => null,
    XAxis: () => null,
    YAxis: () => null,
  };
});

import { ImpactChart } from '../ImpactChart';

// PA 2.8, MA 1.8, LMS 1.4, LTS 1.4, CNL 1.4, TF 0.8, EF 0.4
function calc(mainScores: Record<string, number>): PrismCalculations {
  return { mainScores, scoredCriteria: 7, totalScore: 0, ps: 0, psModel: 'lookup' };
}

const MIXED = { PA: 8, MA: 6, LMS: 5, LTS: 5, CNL: 4, TF: 2, EF: 5 };

describe('ImpactChart', () => {
  it('plots nothing until all 7 criteria are scored, and says how many are', () => {
    render(<ImpactChart calculations={{ mainScores: { PA: 9, MA: 7, LMS: 4, LTS: 6 }, scoredCriteria: 4, totalScore: null, ps: null, psModel: 'lookup' }} />);

    expect(screen.getByRole('heading', { name: '4 of 7 Criteria Scored' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /table/i })).not.toBeInTheDocument();
  });

  it('titles the chart with the biggest strength and the biggest weakness', () => {
    render(<ImpactChart calculations={calc(MIXED)} />);
    // PA (8-5)*2.8 = 8.4; TF (2-5)*0.8 = -2.4; CNL (4-5)*1.4 = -1.4
    expect(
      screen.getByRole('heading', { name: 'Biggest Strength: Product Advantage; Biggest Weakness: Technical Feasibility' }),
    ).toBeInTheDocument();
  });

  it('names every criterion that ties for first', () => {
    render(<ImpactChart calculations={calc({ PA: 5, MA: 5, LMS: 7, LTS: 7, CNL: 5, TF: 5, EF: 5 })} />);
    expect(
      screen.getByRole('heading', {
        name: 'Biggest Strengths: Leverages Marketing Strengths and Leverages Technological Strengths; No Weaknesses',
      }),
    ).toBeInTheDocument();
  });

  it('says so when there are no strengths, or nothing moves the score', () => {
    const { rerender } = render(<ImpactChart calculations={calc({ PA: 3, MA: 5, LMS: 5, LTS: 5, CNL: 5, TF: 5, EF: 5 })} />);
    expect(screen.getByRole('heading', { name: 'No Strengths; Biggest Weakness: Product Advantage' })).toBeInTheDocument();

    rerender(<ImpactChart calculations={calc({ PA: 5, MA: 5, LMS: 5, LTS: 5, CNL: 5, TF: 5, EF: 5 })} />);
    expect(screen.getByRole('heading', { name: 'Every Criterion Is Neutral at 5' })).toBeInTheDocument();
  });

  it('sorts by impact and colors only the bars the title names', () => {
    render(<ImpactChart calculations={calc(MIXED)} />);
    const bars = within(screen.getByRole('list', { name: 'bars' })).getAllByRole('listitem');
    expect(bars.map((b) => b.textContent)).toEqual([
      'Product Advantage|8.4',
      'Market Attractiveness|1.8',
      'Leverages Marketing Strengths|0',
      'Leverages Technological Strengths|0',
      'Environmental Factors|0',
      'Customer Need Level|-1.4',
      'Technical Feasibility|-2.4',
    ]);
    expect(bars.map((b) => b.dataset['fill'])).toEqual([
      'var(--viz-emphasis)',
      'var(--viz-context)',
      'var(--viz-context)',
      'var(--viz-context)',
      'var(--viz-context)',
      'var(--viz-context)',
      'var(--viz-emphasis)',
    ]);
  });

  it('describes the formula in the notes and shows the numbers as a table', async () => {
    const user = userEvent.setup();
    render(<ImpactChart calculations={calc(MIXED)} />);
    const figure = screen.getByRole('figure');
    expect(figure).toHaveAccessibleDescription('Impact = (criterion score − 5) × criterion weight (PrismOS convention).');

    await user.click(screen.getByRole('button', { name: 'Table' }));
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows[0]).toHaveTextContent('CriterionScoreWeightImpact');
    expect(rows[1]).toHaveTextContent('Product Advantage8.02.8+8.4');
    expect(rows[7]).toHaveTextContent('Technical Feasibility2.00.8-2.4');
  });

  it('has no axe violations', async () => {
    const { container } = render(<ImpactChart calculations={calc(MIXED)} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
