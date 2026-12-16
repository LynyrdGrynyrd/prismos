import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TrendingUp } from 'lucide-react';
import { StatusBadge } from '../StatusBadge';

describe('StatusBadge', () => {
  it('renders success badge with CheckCircle icon', () => {
    render(<StatusBadge tone="success">On Track</StatusBadge>);
    expect(screen.getByText('On Track')).toBeInTheDocument();
    // Icon should be rendered (hidden from screen readers)
    const badge = screen.getByText('On Track').closest('div');
    expect(badge).toBeInTheDocument();
    const svg = badge?.querySelector('svg');
    expect(svg).toBeInTheDocument();
    expect(svg).toHaveAttribute('aria-hidden', 'true');
  });

  it('renders warning badge', () => {
    render(<StatusBadge tone="warning">At Risk</StatusBadge>);
    expect(screen.getByText('At Risk')).toBeInTheDocument();
  });

  it('renders danger badge', () => {
    render(<StatusBadge tone="danger">Killed</StatusBadge>);
    expect(screen.getByText('Killed')).toBeInTheDocument();
  });

  it('renders neutral badge', () => {
    render(<StatusBadge tone="neutral">Pending</StatusBadge>);
    expect(screen.getByText('Pending')).toBeInTheDocument();
  });

  it('takes an icon in place of the tone\'s and keeps the tone\'s colors', () => {
    render(<StatusBadge tone="danger" icon={TrendingUp}>Over Budget</StatusBadge>);
    const badge = screen.getByText('Over Budget');
    expect(badge).toHaveClass('bg-destructive/10', 'text-destructive');
    expect(badge.querySelectorAll('svg')).toHaveLength(1);
    expect(badge.querySelector('svg')).toHaveClass('lucide-trending-up');
  });

  it('always renders an icon alongside text (never color-only)', () => {
    const { container } = render(
      <StatusBadge tone="success">Active</StatusBadge>,
    );
    const svgs = container.querySelectorAll('svg');
    expect(svgs.length).toBeGreaterThanOrEqual(1);
  });
});
