import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { describe, expect, it } from 'vitest';
import { CALCULATOR_IDS, METHODOLOGY_FRAMEWORKS } from '@/modules/methodology/model/methodology-frameworks';
import { CalculatorIndex } from '../CalculatorIndex';

describe('CalculatorIndex', () => {
  it('links every calculator to its own page, by framework name', async () => {
    const { container } = render(<CalculatorIndex />);

    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([...CALCULATOR_IDS].map((id) => `/calculators/${id}`));
    expect(screen.getByRole('link', { name: 'ECV Gate-Specific' })).toHaveAttribute('href', '/calculators/ecv-gate-specific');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('lists only frameworks that exist', () => {
    const ids = new Set(METHODOLOGY_FRAMEWORKS.map((framework) => framework.id));
    expect([...CALCULATOR_IDS].filter((id) => !ids.has(id))).toEqual([]);
  });
});
