import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { describe, expect, it } from 'vitest';
import { ProbabilityCalculator } from '../ProbabilityCalculator';

describe("ProbabilityCalculator (Cooper's Tables 1 and 2)", () => {
  it('gives Pc for a Table 1 cell, and Pt and Pd from the four Table 2 scores', async () => {
    const user = userEvent.setup();
    const { container } = render(<ProbabilityCalculator />);

    const pc = screen.getByRole('region', { name: 'Pc, Table 1' });
    await user.click(within(pc).getByRole('radio', { name: 'Customer Energizer Product' }));
    await user.click(within(pc).getByRole('radio', { name: 'High Leverage, Familiar Area' }));
    expect(within(pc).getByText('88.5%')).toBeInTheDocument();

    const pt = screen.getByRole('region', { name: 'Pt, Table 2' });
    for (const factor of ['Technical "Gap"', 'Project Complexity', 'Technology Skill Base', 'Availability of People & Facilities']) {
      await user.click(within(within(pt).getByRole('toolbar', { name: factor })).getByRole('button', { name: 'Score 4 of 10' }));
    }
    // 9.0 x 4 + 5.5 = 41.5%; with Pv 80%, Pd = 0.415 / 0.8 = 51.9%.
    expect(within(pt).getByText('41.5%')).toBeInTheDocument();
    expect(within(pt).getByText('51.9%')).toBeInTheDocument();
    expect(within(pt).getByText('Straightforward technically')).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });

  // Cooper (2023), journal p.83: each section is headed by the table's printed title.
  it("heads each section with Cooper's printed table title", () => {
    render(<ProbabilityCalculator />);
    expect(within(screen.getByRole('region', { name: 'Pc, Table 1' })).getByText(
      'Table 1. Probability of Commercial Success Predicted by Two Factors - Assessed at the Beginning of Development.',
    )).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Pt, Table 2' })).getByText(
      'Table 2. Probability of Technical Success Predicted by Four Key Factors - Assessed at the Beginning of Development.',
    )).toBeInTheDocument();
  });
});
