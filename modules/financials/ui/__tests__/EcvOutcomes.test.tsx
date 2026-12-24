import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { calculateAllFinancials, type ProjectFinancials } from '@/modules/financials/model';
import { EcvOutcomes } from '../EcvOutcomes';

/** Robo-Picker at `gate`: S $8M, Pd 62.5%, Pv 80%, Pc 60%, D $600K, V $700K, C $500K. */
const at = (gate: number, overrides: Partial<ProjectFinancials> = {}) => ({
  gate,
  financials: calculateAllFinancials({ ...makeProject().financials, ...overrides }, gate),
});
const endings = () => within(screen.getByRole('list')).getAllByRole('listitem').map((item) => item.textContent);

describe('EcvOutcomes', () => {
  it('lists every ending with its chance and value, under a title that states the risk', () => {
    render(<EcvOutcomes {...at(3)} />);
    const title = '70% Chance of a Loss, Up to $1.8M';
    expect(screen.getByRole('heading', { level: 3, name: title })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: title })).toBeInTheDocument();
    expect(endings()).toEqual([
      'Development fails37.5%-$600K',
      'Testing fails12.5%-$1.3M',
      'Fails in the market20.0%-$1.8M',
      'Succeeds in the market30.0%$6.2M',
    ]);
    expect(screen.getByRole('figure')).toHaveAccessibleDescription('Weighted by chance, the endings average to the ECV of $1,112,500.');
  });

  it('gives each bar the length of its chance, and colors the losses the title talks about', () => {
    render(<EcvOutcomes {...at(3)} />);
    const bars = within(screen.getByRole('list')).getAllByRole('listitem').map((item) => item.querySelector<HTMLElement>('[style]')!.style);
    expect(bars.map((style) => style.width)).toEqual(['37.5%', '12.5%', '20%', '30%']);
    expect(bars.map((style) => style.background)).toEqual([...Array(3).fill('var(--viz-emphasis)'), 'var(--viz-context)']);
  });

  it('leaves out an ending that cannot happen, and says so when nothing can be lost', () => {
    const { rerender } = render(<EcvOutcomes {...at(4, { probabilityValidationSuccess: 1 })} />);
    expect(endings()).toEqual(['Fails in the market40.0%-$1.2M', 'Succeeds in the market60.0%$6.8M']);

    rerender(<EcvOutcomes {...at(5, { probabilityCommercialSuccess: 1 })} />);
    expect(screen.getByRole('heading', { level: 3, name: '100% Chance of a Gain, No Loss' })).toBeInTheDocument();
  });

  it('shows a stage already paid for as losing $0, not -$0', async () => {
    const user = userEvent.setup();
    render(<EcvOutcomes {...at(3, { actualCostByStage: { development: 600_000 } })} />);
    expect(endings()[0]).toBe('Development fails37.5%$0');
    await user.click(screen.getByRole('button', { name: 'Table' }));
    expect(screen.getByRole('row', { name: 'Development fails 37.5% $0' })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: 'Succeeds in the market 30.0% $6,800,000' })).toBeInTheDocument();
  });

  it('draws nothing where there is no ECV', () => {
    const { container } = render(<EcvOutcomes {...at(3, { cashFlows: [] })} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('has no axe violations', async () => {
    const { container } = render(<EcvOutcomes {...at(3)} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
