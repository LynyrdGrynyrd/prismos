import { render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { DEFAULT_PS_MODEL, PRISM_CRITERIA } from '@/modules/prism/model';
import type { PrismCalculations, PrismEvaluationModel, PrismRater } from '@/modules/projects/model';
import { PrismHighlights } from '../PrismHighlights';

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

describe('PrismHighlights', () => {
  it('ranks top strengths by weighted impact, not raw score', async () => {
    const calculations: PrismCalculations = {
      ...COMPLETE,
      mainScores: { PA: 7, MA: 5, LMS: 5, LTS: 5, CNL: 5, TF: 9, EF: 10 },
      totalScore: 60.8,
    };
    const { container } = render(<PrismHighlights psModel={DEFAULT_PS_MODEL} project={makeProject({ prismEvaluations: [evaluation('eval-1', calculations)] })} />);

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
    render(<PrismHighlights psModel={DEFAULT_PS_MODEL} project={makeProject({ prismEvaluations: [evaluation('eval-1', calculations)] })} />);

    const weakness = within(screen.getByRole('list', { name: 'Biggest weakness' })).getByRole('listitem');
    expect(weakness).toHaveTextContent('Technical Feasibility-1.6');
  });

  it('shows nothing for a partial scorecard', () => {
    const partial: PrismCalculations = { mainScores: { PA: 9 }, scoredCriteria: 1, totalScore: null, ps: null, psModel: 'lookup' };
    const { container } = render(<PrismHighlights psModel={DEFAULT_PS_MODEL} project={makeProject({ prismEvaluations: [evaluation('eval-1', partial)] })} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the AI jury's consensus beside the team's profile (P-03)", () => {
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
      <PrismHighlights psModel={DEFAULT_PS_MODEL} project={makeProject({ prismEvaluations: [scored([[run('c', 'Claude'), 6], [run('g', 'Gemini'), 6]])] })} />,
    );
    expect(screen.getByText('AI consensus').parentElement).toHaveTextContent('AI consensus60.0');

    rerender(
      <PrismHighlights psModel={DEFAULT_PS_MODEL} project={makeProject({ prismEvaluations: [scored([[run('c', 'Claude'), 5], [run('g', 'Gemini'), 7]])] })} />,
    );
    const row = screen.getByText('AI consensus').parentElement!;
    expect(row).toHaveTextContent('No consensus');
    expect(within(row).getByRole('img', { name: 'Warning' })).toBeInTheDocument();

    rerender(<PrismHighlights psModel={DEFAULT_PS_MODEL} project={makeProject({ prismEvaluations: [scored([[run('c', 'Claude'), 6]])] })} />);
    expect(screen.queryByText('AI consensus')).not.toBeInTheDocument();
  });

  it('shows nothing for an AI-adoption project, even one carrying an evaluation (S-11)', () => {
    const tool = makeProject({ trackType: 'ai-adoption', processVariant: 'rapid', gateNumber: 2, prismEvaluations: [evaluation('eval-1', COMPLETE)] });
    const { container } = render(<PrismHighlights psModel={DEFAULT_PS_MODEL} project={tool} />);
    expect(container).toBeEmptyDOMElement();
  });
});
