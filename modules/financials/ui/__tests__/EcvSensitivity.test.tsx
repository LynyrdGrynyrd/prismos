import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { ProjectFinancials } from '@/modules/financials/model';
import { deriveFinancials, type PrismProject } from '@/modules/projects/model';
import { EcvSensitivity } from '../EcvSensitivity';

function project(financials: Partial<ProjectFinancials> = {}, overrides: Partial<PrismProject> = {}): PrismProject {
  const changed = makeProject({ ...overrides, financials: { ...makeProject().financials, ...financials } });
  return { ...changed, financials: deriveFinancials(changed) };
}
const row = (term: string | RegExp) => screen.getByText(term).closest('div')!;

describe('EcvSensitivity', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date(2026, 11, 24, 12), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  // Costs weigh $1,287,500: over 8M x 0.5 that is Pc 32.2%, over 0.3 a payoff of $4.3M. A year at 5%: 2,150,000 / 1.05 - 1,037,500.
  it('says how low Pc and the payoff can go, and what a year of waiting costs', () => {
    render(<EcvSensitivity project={project()} />);
    expect(row('Break-even Pc')).toHaveTextContent('32.2%The ECV is $0 there. Pc is 60.0% now.');
    expect(row('Break-even payoff')).toHaveTextContent('$4.3MThe ECV is $0 there. The payoff is $8.0M now.');
    expect(row('ECV if launch waits a year')).toHaveTextContent('$1.0M$1.1M without the wait');
    expect(screen.queryByText(/^ECV with a/)).toBeNull();
  });

  it('counts the wait to a launch date ahead', () => {
    // 1,096 days at 5%: 2,150,000 / 1.05^3 - 1,037,500 = about $820K.
    render(<EcvSensitivity project={project({}, { targetLaunchDate: '2029-12-24' })} />);
    expect(row('ECV with a Dec 24, 2029 launch')).toHaveTextContent('$820K');
  });

  it.each([
    ['a launch date behind it', { targetLaunchDate: '2026-12-24' }],
    ['a product already launched', { targetLaunchDate: '2029-12-24', actualLaunchDate: '2026-12-01' }],
  ])('counts no wait for %s', (_when, overrides) => {
    render(<EcvSensitivity project={project({}, overrides)} />);
    expect(screen.queryByText(/^ECV with a/)).toBeNull();
  });

  it('says when no Pc and no payoff would bring the ECV to $0', () => {
    const { rerender } = render(<EcvSensitivity project={project({ devCost: 20_000_000 })} />);
    expect(row('Break-even Pc')).toHaveTextContent('—Below $0 at any Pc');
    rerender(<EcvSensitivity project={project({ probabilityCommercialSuccess: 0 })} />);
    expect(row('Break-even payoff')).toHaveTextContent('—Below $0 at any payoff');
  });

  it('shows nothing where there is no ECV', () => {
    const { container } = render(<EcvSensitivity project={project({ cashFlows: [] })} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('has no axe violations', async () => {
    const { container } = render(<EcvSensitivity project={project({}, { targetLaunchDate: '2029-12-24' })} />);
    vi.useRealTimers();
    expect(await axe(container)).toHaveNoViolations();
  });
});
