import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { FuzzyTriangleChart } from '../FuzzyTriangleChart';

describe('FuzzyTriangleChart', () => {
  it('titles the chart with the share of the pay-off area above $0', () => {
    render(<FuzzyTriangleChart pessimistic={-2_000_000} mostLikely={5_000_000} optimistic={15_000_000} share={0.9418} />);
    expect(screen.getByRole('heading', { name: '94% of the Pay-Off Area Is Above $0' })).toBeInTheDocument();
  });

  it('says when the whole range sits on one side of $0', () => {
    const { rerender } = render(<FuzzyTriangleChart pessimistic={0} mostLikely={1} optimistic={2} share={1} />);
    expect(screen.getByRole('heading', { name: 'The Whole Pay-Off Range Is Above $0' })).toBeInTheDocument();

    rerender(<FuzzyTriangleChart pessimistic={-3} mostLikely={-2} optimistic={0} share={0} />);
    expect(screen.getByRole('heading', { name: 'The Whole Pay-Off Range Is at or Below $0' })).toBeInTheDocument();
  });

  it('colors the area above $0 and leaves the area below it gray', () => {
    const { container } = render(
      <FuzzyTriangleChart pessimistic={-2_000_000} mostLikely={5_000_000} optimistic={15_000_000} share={0.94} />,
    );
    const fills = [...container.querySelectorAll('polygon')].map((p) => p.getAttribute('fill'));
    expect(fills).toEqual(['var(--viz-context)', 'var(--viz-emphasis)']);
    expect(screen.getByText('$0')).toBeInTheDocument();
  });

  it('shows the three scenarios as a table', async () => {
    const user = userEvent.setup();
    render(<FuzzyTriangleChart pessimistic={-2_000_000} mostLikely={5_000_000} optimistic={15_000_000} share={0.94} />);
    await user.click(screen.getByRole('button', { name: 'Table' }));
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows.map((r) => r.textContent)).toEqual([
      'ScenarioNPV',
      'Pessimistic-$2,000,000',
      'Most likely$5,000,000',
      'Optimistic$15,000,000',
    ]);
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <FuzzyTriangleChart pessimistic={-2_000_000} mostLikely={5_000_000} optimistic={15_000_000} share={0.94} />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
