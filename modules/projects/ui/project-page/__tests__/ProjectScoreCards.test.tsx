import { render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { DEFAULT_PS_MODEL, PRISM_CRITERIA } from '@/modules/prism/model';
import type { PrismCalculations, PrismEvaluationModel, PrismRater } from '@/modules/projects/model';
import { ProjectScoreCards } from '../ProjectScoreCards';

function evaluation(id: string, calculations: PrismCalculations): PrismEvaluationModel {
  return {
    id,
    projectId: 'proj-1',
    name: id,
    mode: 'individual',
    raters: [],
    raterScores: [],
    calculations,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

const COMPLETE: PrismCalculations = {
  mainScores: { PA: 8, MA: 7, LMS: 6, LTS: 6, CNL: 7, TF: 6, EF: 5 },
  scoredCriteria: 7,
  totalScore: 68.6,
  ps: 61.2,
  psModel: 'lookup',
};

describe('ProjectScoreCards', () => {
  it('shows the scored count and no Ps until all 7 criteria are scored', async () => {
    const partial: PrismCalculations = { mainScores: { PA: 8, MA: 7, LMS: 6, LTS: 6 }, scoredCriteria: 4, totalScore: null, ps: null, psModel: 'lookup' };
    const { container } = render(<ProjectScoreCards psModel={DEFAULT_PS_MODEL} project={makeProject({ prismEvaluations: [evaluation('eval-1', partial)] })} />);

    expect(screen.getByText('4 of 7 scored')).toBeInTheDocument();
    const ps = screen.getByText('Ps (PRISM estimate)').parentElement!.parentElement!;
    expect(ps).toHaveTextContent('—');
    expect(ps.textContent).not.toMatch(/\d%/);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('ranks top strengths by weighted impact, not raw score', async () => {
    const calculations: PrismCalculations = {
      ...COMPLETE,
      mainScores: { PA: 7, MA: 5, LMS: 5, LTS: 5, CNL: 5, TF: 9, EF: 10 },
      totalScore: 60.8,
    };
    const { container } = render(<ProjectScoreCards psModel={DEFAULT_PS_MODEL} project={makeProject({ prismEvaluations: [evaluation('eval-1', calculations)] })} />);

    const strengths = within(screen.getByRole('list', { name: 'Top strengths' })).getAllByRole('listitem');
    expect(strengths.map((row) => row.textContent)).toEqual([
      'Product Advantage+5.6',
      'Technical Feasibility+3.2',
      'Environmental Factors+2.0',
    ]);
    expect(screen.getByText('Biggest weakness').nextElementSibling).toHaveTextContent('None');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('names the biggest weakness with its signed impact', () => {
    const calculations: PrismCalculations = { ...COMPLETE, mainScores: { ...COMPLETE.mainScores, TF: 3 } };
    render(<ProjectScoreCards psModel={DEFAULT_PS_MODEL} project={makeProject({ prismEvaluations: [evaluation('eval-1', calculations)] })} />);

    const weakness = within(screen.getByRole('list', { name: 'Biggest weakness' })).getByRole('listitem');
    expect(weakness).toHaveTextContent('Technical Feasibility-1.6');
  });

  it('shows no strengths for a partial scorecard', () => {
    const partial: PrismCalculations = { mainScores: { PA: 9 }, scoredCriteria: 1, totalScore: null, ps: null, psModel: 'lookup' };
    render(<ProjectScoreCards psModel={DEFAULT_PS_MODEL} project={makeProject({ prismEvaluations: [evaluation('eval-1', partial)] })} />);

    expect(screen.queryByText('Top strengths')).not.toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('sizes the ECV to fit a third-width card at tablet width (B-22)', () => {
    render(<ProjectScoreCards psModel={DEFAULT_PS_MODEL} project={makeProject({ prismEvaluations: [evaluation('eval-1', COMPLETE)], financials: { ...makeProject().financials, ecv: -508_000 } })} />);
    const ecv = screen.getByLabelText('negative ECV').parentElement!;
    expect(ecv).toHaveTextContent('-$508K');
    expect(ecv).toHaveClass('text-3xl', 'lg:text-4xl', 'max-w-full');
    expect(ecv).not.toHaveClass('text-4xl');
  });

  describe('the ECV card', () => {
    const card = (overrides: Parameters<typeof makeProject>[0] = {}) => {
      render(<ProjectScoreCards psModel={DEFAULT_PS_MODEL} project={makeProject({ prismEvaluations: [evaluation('eval-1', COMPLETE)], ...overrides })} />);
      return screen.getByText('ECV').parentElement!.parentElement!;
    };

    it('says the ECV is an average, with the chance of a gain and the PI', () => {
      expect(card()).toHaveTextContent('ECV$1.1Mon average, Gate 3 formulaChance of a gain30%Productivity index (PI)0.62');
      expect(screen.queryByLabelText('negative ECV')).toBeNull();
    });

    it('names the formula of the stage, where a variant holds no gate for it', () => {
      expect(card({ processVariant: 'xpress', stage: 'testing' })).toHaveTextContent('Gate 4 formula');
    });

    it.each([
      ['without a cash flow', { financials: { ...makeProject().financials, cashFlows: [], ecv: null } }, 'Needs a cash flow'],
      ['at Gate 1', { gateNumber: 1, stage: 'discovery' as const, financials: { ...makeProject().financials, ecv: null } }, 'Too early at Gate 1'],
    ])('says why there is none %s', (_when, overrides, reason) => {
      expect(card(overrides)).toHaveTextContent(new RegExp(`^ECV—${reason}$`));
    });
  });

  it('names the PRISM estimate and shows the exact disclaimer', () => {
    render(<ProjectScoreCards psModel={DEFAULT_PS_MODEL} project={makeProject({ prismEvaluations: [evaluation('eval-1', COMPLETE)] })} />);

    expect(screen.getByText('Ps (PRISM estimate)')).toBeInTheDocument();
    expect(screen.getByText('Ps approximation from examples Cooper published (2025), never checked against outcomes. The exact algorithm was not disclosed.')).toBeInTheDocument();
  });

  it('shows the last evaluation, the one the scoring page edits', () => {
    const older: PrismCalculations = { ...COMPLETE, totalScore: 40.1, ps: 30.0 };
    render(
      <ProjectScoreCards
        psModel={DEFAULT_PS_MODEL}
        project={makeProject({ prismEvaluations: [evaluation('eval-older', older), evaluation('eval-1', COMPLETE)] })}
      />,
    );

    expect(screen.getByText('68.6')).toBeInTheDocument();
    expect(screen.getByText('61%')).toBeInTheDocument();
  });

  it("shows the AI jury's consensus under the team's score, never in place of it (P-03)", () => {
    const team: PrismRater = { id: 'team', name: 'Team', type: 'human' };
    const run = (id: string, model: string): PrismRater => ({ id, name: `${model} run 1`, type: 'ai-generated', model });
    const uniform = (raterId: string, score: number) => ({
      raterId,
      criterionScores: PRISM_CRITERIA.map((c) => ({ criterionId: c.id, subFactorScores: c.subFactors.map((sf) => ({ subFactorId: sf.id, score })) })),
    });
    const scored = (models: [PrismRater, number][]) => {
      const raters = [team, ...models.map(([r]) => r)];
      const raterScores = [uniform('team', 8), ...models.map(([r, score]) => uniform(r.id, score))];
      const teamScores = Object.fromEntries(PRISM_CRITERIA.map((c) => [c.id, 8]));
      return { ...evaluation('eval-1', { ...COMPLETE, mainScores: teamScores, totalScore: 80, ps: 74.2 }), raters, raterScores };
    };

    const { rerender } = render(
      <ProjectScoreCards psModel={DEFAULT_PS_MODEL} project={makeProject({ prismEvaluations: [scored([[run('c', 'Claude'), 6], [run('g', 'Gemini'), 6]])] })} />,
    );
    expect(screen.getByText('80.0')).toBeInTheDocument();
    expect(screen.getByText('AI consensus').parentElement).toHaveTextContent('AI consensus60.0');

    rerender(
      <ProjectScoreCards psModel={DEFAULT_PS_MODEL} project={makeProject({ prismEvaluations: [scored([[run('c', 'Claude'), 5], [run('g', 'Gemini'), 7]])] })} />,
    );
    const row = screen.getByText('AI consensus').parentElement!;
    expect(row).toHaveTextContent('No consensus');
    expect(within(row).getByRole('img', { name: 'Warning' })).toBeInTheDocument();

    rerender(<ProjectScoreCards psModel={DEFAULT_PS_MODEL} project={makeProject({ prismEvaluations: [scored([[run('c', 'Claude'), 6]])] })} />);
    expect(screen.queryByText('AI consensus')).not.toBeInTheDocument();
  });

  it('shows no PRISM score, Ps or ECV for an AI-adoption project, even one carrying an evaluation (S-11)', () => {
    const tool = makeProject({ trackType: 'ai-adoption', processVariant: 'rapid', gateNumber: 2, prismEvaluations: [evaluation('eval-1', COMPLETE)] });
    const { container } = render(<ProjectScoreCards psModel={DEFAULT_PS_MODEL} project={tool} />);
    expect(container).toBeEmptyDOMElement();
  });
});
