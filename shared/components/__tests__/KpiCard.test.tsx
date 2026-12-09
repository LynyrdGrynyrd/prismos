import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { KpiCard } from '../KpiCard';

describe('KpiCard', () => {
  it('renders title, value, and hint', () => {
    render(
      <KpiCard
        title="Active Projects"
        value={12}
        tone="indigo"
        hint="across 3 portfolios"
      />,
    );

    expect(screen.getByText('Active Projects')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('across 3 portfolios')).toBeInTheDocument();
  });

  it('renders without hint', () => {
    render(
      <KpiCard title="ECV Total" value="$4.2M" tone="emerald" />,
    );

    expect(screen.getByText('ECV Total')).toBeInTheDocument();
    expect(screen.getByText('$4.2M')).toBeInTheDocument();
  });

  it('renders string values', () => {
    render(
      <KpiCard title="Pipeline Health" value="Good" tone="slate" />,
    );

    expect(screen.getByText('Good')).toBeInTheDocument();
  });
});
