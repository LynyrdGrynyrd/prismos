import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { ChartFrame } from '../ChartFrame';

const table = {
  columns: [{ label: 'Stage' }, { label: 'Projects', numeric: true }],
  rows: [
    ['Scoping', 3],
    ['Development', 5],
  ],
};

function renderFrame(withTable = true) {
  return render(
    <ChartFrame
      title="8 Active, Most in Development"
      subtitle="Projects per stage"
      notes="Killed and completed projects are not counted."
      {...(withTable ? { table } : {})}
    >
      <svg data-testid="chart" />
    </ChartFrame>,
  );
}

describe('ChartFrame', () => {
  it('names the figure by its title and describes it by its notes', () => {
    renderFrame();
    const figure = screen.getByRole('figure', { name: '8 Active, Most in Development' });
    expect(figure).toHaveAccessibleDescription('Killed and completed projects are not counted.');
    expect(screen.getByRole('heading', { name: '8 Active, Most in Development' })).toBeInTheDocument();
    expect(screen.getByText('Projects per stage')).toBeInTheDocument();
  });

  it('swaps the chart for a table with the same numbers', async () => {
    const user = userEvent.setup();
    renderFrame();
    const toggle = screen.getByRole('button', { name: 'Table' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    await user.click(toggle);

    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByTestId('chart')).not.toBeInTheDocument();
    const headers = screen.getAllByRole('columnheader');
    expect(headers.map((h) => h.textContent)).toEqual(['Stage', 'Projects']);
    expect(headers[0]).toHaveAttribute('scope', 'col');
    const cells = screen.getAllByRole('cell').map((c) => c.textContent);
    expect(cells).toEqual(['Scoping', '3', 'Development', '5']);
  });

  // A-08: at 375 px the table scrolls sideways, and its scroll area took no keyboard focus.
  it('puts the table in a named scroll area that takes keyboard focus', async () => {
    const user = userEvent.setup();
    renderFrame();
    await user.click(screen.getByRole('button', { name: 'Table' }));

    const region = screen.getByRole('region', { name: '8 Active, Most in Development: table' });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(region).toContainElement(screen.getByRole('table'));
  });

  // A-09: in the dark theme a pressed toggle lost its label on hover (1.21:1).
  it('keeps the pressed toggle on the secondary colors on hover', () => {
    renderFrame();
    expect(screen.getByRole('button', { name: 'Table' })).toHaveClass(
      'aria-pressed:hover:bg-secondary',
      'aria-pressed:hover:text-secondary-foreground',
    );
  });

  it('toggles by keyboard', async () => {
    const user = userEvent.setup();
    renderFrame();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Table' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('table')).toBeInTheDocument();
    await user.keyboard(' ');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByTestId('chart')).toBeInTheDocument();
  });

  it('puts actions beside the table toggle', () => {
    render(
      <ChartFrame title="T" actions={<button type="button">Export PNG</button>} table={table}>
        <svg />
      </ChartFrame>,
    );
    expect(screen.getByRole('button', { name: 'Export PNG' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Table' })).toBeInTheDocument();
  });

  it('offers no table toggle without table data', () => {
    renderFrame(false);
    expect(screen.queryByRole('button', { name: 'Table' })).not.toBeInTheDocument();
  });

  it('has no axe violations in chart or table view', async () => {
    const user = userEvent.setup();
    const { container } = renderFrame();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole('button', { name: 'Table' }));
    expect(await axe(container)).toHaveNoViolations();
  });
});
