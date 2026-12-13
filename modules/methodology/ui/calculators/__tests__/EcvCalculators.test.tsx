import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NO_VALUE } from '@/shared/lib/format-utils';
import { EcvGateCalculator } from '../EcvGateCalculator';
import { EcvStandardCalculator } from '../EcvStandardCalculator';

describe('ECV calculator results', () => {
  it('colors the standard ECV by its sign and shows NO_VALUE without an input', () => {
    render(<EcvStandardCalculator />);
    expect(screen.getByText('Expected Commercial Value')).toBeInTheDocument();
    expect(screen.getByText('$1.4M')).toHaveClass('text-green-600');

    fireEvent.change(screen.getByLabelText('PV — Present Value'), { target: { value: '0' } });
    expect(screen.getByText('-$1.1M')).toHaveClass('text-red-600');

    fireEvent.change(screen.getByLabelText('Pts — Probability of Success (0–1)'), { target: { value: '' } });
    expect(screen.getByText(NO_VALUE)).toHaveClass('text-muted-foreground');
  });

  it('shows the Gate 3 Robo-Picker ECV under the gate label', () => {
    render(<EcvGateCalculator />);
    expect(screen.getByText('Gate 3 — Development — Expected Commercial Value')).toBeInTheDocument();
    expect(screen.getByText('$1.1M')).toHaveClass('text-green-600');
    expect(screen.getAllByRole('button', { name: 'Copy Values' })).toHaveLength(1);
  });
});
