import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { ProjectFinancials } from '@/modules/financials/model';
import { deriveFinancials, type PrismProject } from '@/modules/projects/model';
import { EcvDashboard } from '../EcvDashboard';

/** Robo-Picker (ECV $1,112,500 at Gate 3) with some fields changed, its financials derived as the store does. */
function project({ financials, ...overrides }: Omit<Partial<PrismProject>, 'financials'> & { financials?: Partial<ProjectFinancials> } = {}): PrismProject {
  const changed = makeProject({ ...overrides, financials: { ...makeProject().financials, ...financials } });
  return { ...changed, financials: deriveFinancials(changed) };
}

const figure = (term: string) => screen.getByText(term).closest('div')!;

describe('EcvDashboard', () => {
  it('reads the ECV and the chance of a gain in words, then the exact figures', () => {
    render(<EcvDashboard project={project()} />);
    expect(screen.getByText('$1.1M on average. 30% chance of a gain.')).toBeInTheDocument();
    expect(figure('ECV')).toHaveTextContent('ECV$1,112,500Gate 3 formula');
    expect(figure('Productivity index (PI)')).toHaveTextContent('0.62ECV ÷ $1,800,000 still ahead');
  });

  it('counts only the money still ahead: half of D spent raises both', () => {
    render(<EcvDashboard project={project({ financials: { actualCostByStage: { development: 300_000 } } })} />);
    expect(figure('ECV')).toHaveTextContent('$1,412,500');
    expect(figure('Productivity index (PI)')).toHaveTextContent('0.94ECV ÷ $1,500,000 still ahead');
  });

  it('names the formula of the stage the project is in, not of its last gate', () => {
    // XPress holds no gate after 3, but in Launch only C is ahead.
    render(<EcvDashboard project={project({ processVariant: 'xpress', stage: 'launch' })} />);
    expect(figure('ECV')).toHaveTextContent('$4,300,000Gate 5 formula');
  });

  it('marks a negative ECV with an icon and its sign, and a positive one with no green check', () => {
    const { container, rerender } = render(<EcvDashboard project={project({ financials: { devCost: 3_000_000 } })} />);
    const headline = screen.getByText(/^-\$1\.3M on average\. 30% chance of a gain\.$/);
    expect(headline).toHaveClass('text-destructive');
    expect(headline.querySelector('svg')).not.toBeNull();

    rerender(<EcvDashboard project={project()} />);
    expect(container.querySelector('.text-success')).toBeNull();
  });

  it.each([
    ['without a cash flow', { financials: { cashFlows: [] } }, 'Needs a cash flow'],
    ['at Gate 1', { gateNumber: 1, stage: 'discovery' }, 'Too early at Gate 1'],
    ['for an AI-adoption project', { trackType: 'ai-adoption', processVariant: 'rapid', gateNumber: 2 }, 'Not computed for AI-adoption projects'],
  ] as const)('says why there is no ECV %s, never $0', (_when, overrides, reason) => {
    const { container } = render(<EcvDashboard project={project(overrides as Parameters<typeof project>[0])} />);
    expect(screen.getByText(reason)).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\$|%|PI/);
    expect(container.querySelector('.text-success')).toBeNull();
  });

  describe('the PI', () => {
    it('divides by person-days for a team that ranks by people', () => {
      render(<EcvDashboard project={project({ financials: { resourcesRemainingUnit: 'person-days', resourcesRemaining: 1_250 } })} />);
      expect(figure('Productivity index (PI)')).toHaveTextContent('890.00ECV ÷ 1,250 person-days still ahead');
    });

    it('says what is missing when it cannot divide', () => {
      const { unmount } = render(<EcvDashboard project={project({ financials: { resourcesRemainingUnit: 'person-days', resourcesRemaining: 0 } })} />);
      expect(figure('Productivity index (PI)')).toHaveTextContent('—Needs the person-days still ahead');
      unmount();
      render(<EcvDashboard project={project({ gateNumber: 5, stage: 'launch', financials: { actualCostByStage: { launch: 500_000 } } })} />);
      expect(figure('Productivity index (PI)')).toHaveTextContent('—Nothing left to spend');
    });
  });

  it('names the costs nobody entered, and does not call them paid', () => {
    const { rerender } = render(<EcvDashboard project={project({ financials: { validationCost: 0 } })} />);
    expect(screen.getByText('Testing cost not entered, so the ECV counts $0.')).toBeInTheDocument();
    rerender(<EcvDashboard project={project({ gateNumber: 5, stage: 'launch', financials: { commercializationCost: 0 } })} />);
    expect(screen.getByText('Launch cost not entered, so the ECV counts $0.')).toBeInTheDocument();
    expect(figure('Productivity index (PI)')).toHaveTextContent('—Needs the costs still ahead');
    rerender(<EcvDashboard project={project({ gateNumber: 5, stage: 'launch', financials: { commercializationCost: 0, zeroCosts: ['commercializationCost'] } })} />);
    expect(screen.queryByText(/not entered/)).toBeNull();
    expect(figure('Productivity index (PI)')).toHaveTextContent('—Nothing left to spend');
  });

  describe('chances nobody entered', () => {
    const even = {
      probabilityFeasibilitySuccess: 0.5,
      probabilityDevelopmentSuccess: 0.5,
      probabilityValidationSuccess: 0.5,
      probabilityCommercialSuccess: 0.5,
    };
    const warning = 'The chances of success are still the 50% a new project starts with.';

    it('are said to be the starting 50%', () => {
      render(<EcvDashboard project={project({ financials: even })} />);
      expect(screen.getByText(warning)).toBeInTheDocument();
    });

    it('are not, once someone has entered one', () => {
      const { unmount } = render(<EcvDashboard project={project({ financials: { ...even, probabilitiesSetAt: '2026-12-01T00:00:00Z' } })} />);
      expect(screen.queryByText(warning)).toBeNull();
      unmount();
      render(<EcvDashboard project={project()} />);
      expect(screen.queryByText(warning)).toBeNull();
    });
  });

  it.each([['with an ECV', {}], ['without one', { financials: { cashFlows: [] } }]])('passes vitest-axe %s', async (_when, overrides) => {
    const { container } = render(<EcvDashboard project={project(overrides)} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
