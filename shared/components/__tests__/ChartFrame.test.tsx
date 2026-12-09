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
      table={withTable ? table : undefined}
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
