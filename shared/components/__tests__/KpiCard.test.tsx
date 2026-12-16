import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { KpiCard } from '../KpiCard';

describe('KpiCard', () => {
  it('renders title, value, and hint', () => {
    render(
      <KpiCard
        title="Active Projects"
        value={12}
        tone="neutral"
        hint="across 3 portfolios"
      />,
    );

    expect(screen.getByText('Active Projects')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('across 3 portfolios')).toBeInTheDocument();
  });

  it('renders without hint', () => {
    render(
      <KpiCard title="ECV Total" value="$4.2M" tone="success" />,
    );

    expect(screen.getByText('ECV Total')).toBeInTheDocument();
    expect(screen.getByText('$4.2M')).toBeInTheDocument();
  });

  it('renders string values', () => {
    render(
      <KpiCard title="Pipeline Health" value="Good" tone="neutral" />,
    );

    expect(screen.getByText('Good')).toBeInTheDocument();
  });
});

describe('KpiCard status (U-21)', () => {
  it('shows a status icon with its text beside the value, never color alone', () => {
    const { container } = render(<KpiCard title="Kill Rate" value="25%" tone="warning" />);
    const value = screen.getByText('25%').parentElement!;
    expect(value.querySelector('svg')).not.toBeNull();
    expect(value).toHaveTextContent('Needs attention');
    expect(container.querySelectorAll('svg')).toHaveLength(1);
  });

  it('names each tone, and gives neutral no status', () => {
    for (const [tone, label] of [['success', 'On track'], ['danger', 'Off track'], ['info', 'For information']] as const) {
      const { unmount } = render(<KpiCard title="Hit Rate" value="60%" tone={tone} />);
      expect(screen.getByText(label)).toHaveClass('sr-only');
      unmount();
    }
    const { container } = render(<KpiCard title="Projects" value={3} tone="neutral" />);
    expect(container.querySelector('svg')).toBeNull();
  });

  it('has no axe violations in any tone', async () => {
    for (const tone of ['success', 'warning', 'danger', 'info', 'neutral'] as const) {
      const { container, unmount } = render(<KpiCard title="Average Ps (PRISM estimate)" value="57%" tone={tone} hint="A hint" />);
      expect(await axe(container)).toHaveNoViolations();
      unmount();
    }
  });
});
