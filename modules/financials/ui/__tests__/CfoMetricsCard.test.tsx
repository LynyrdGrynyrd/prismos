import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { CfoMetricsCard } from '../CfoMetricsCard';

describe('CfoMetricsCard', () => {
  it('renders unrisked NPV, IRR, and discounted payback with disclaimer', async () => {
    const { financials } = makeProject();
    const { container } = render(<CfoMetricsCard financials={financials} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Unrisked Financial Metrics' })).toBeInTheDocument();
    expect(screen.getByText('Unrisked NPV')).toBeInTheDocument();
    expect(screen.getByText('IRR')).toBeInTheDocument();
    expect(screen.getByText('Discounted Payback')).toBeInTheDocument();
    expect(screen.getByText(/separate from gate-specific ECV/i)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('shows dashes rather than zeroes when cash flows or costs are missing', () => {
    const { financials } = makeProject();
    render(<CfoMetricsCard financials={{ ...financials, cashFlows: [] }} />);
    expect(screen.getAllByText('—')).toHaveLength(3);
  });
});
