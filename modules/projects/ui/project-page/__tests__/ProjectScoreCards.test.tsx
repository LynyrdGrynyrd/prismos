import { render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { PrismCalculations, PrismEvaluationModel } from '@/modules/projects/model';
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
    const { container } = render(<ProjectScoreCards project={makeProject({ prismEvaluations: [evaluation('eval-1', partial)] })} />);

    expect(screen.getByText('4 of 7 scored')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\d%/);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('ranks top strengths by weighted impact, not raw score', async () => {
    const calculations: PrismCalculations = {
      ...COMPLETE,
      mainScores: { PA: 7, MA: 5, LMS: 5, LTS: 5, CNL: 5, TF: 9, EF: 10 },
      totalScore: 60.8,
    };
    const { container } = render(<ProjectScoreCards project={makeProject({ prismEvaluations: [evaluation('eval-1', calculations)] })} />);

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
    render(<ProjectScoreCards project={makeProject({ prismEvaluations: [evaluation('eval-1', calculations)] })} />);

    const weakness = within(screen.getByRole('list', { name: 'Biggest weakness' })).getByRole('listitem');
    expect(weakness).toHaveTextContent('Technical Feasibility-1.6');
  });

  it('shows no strengths for a partial scorecard', () => {
    const partial: PrismCalculations = { mainScores: { PA: 9 }, scoredCriteria: 1, totalScore: null, ps: null, psModel: 'lookup' };
    render(<ProjectScoreCards project={makeProject({ prismEvaluations: [evaluation('eval-1', partial)] })} />);

    expect(screen.queryByText('Top strengths')).not.toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('names the PRISM estimate and shows the exact disclaimer', () => {
    render(<ProjectScoreCards project={makeProject({ prismEvaluations: [evaluation('eval-1', COMPLETE)] })} />);

    expect(screen.getByText('Ps (PRISM estimate)')).toBeInTheDocument();
    expect(screen.getByText('Ps approximation based on published validation data (Cooper, 2025). The exact algorithm was not disclosed.')).toBeInTheDocument();
  });

  it('shows the last evaluation, the one the scoring page edits', () => {
    const older: PrismCalculations = { ...COMPLETE, totalScore: 40.1, ps: 30.0 };
    render(
      <ProjectScoreCards
        project={makeProject({ prismEvaluations: [evaluation('eval-older', older), evaluation('eval-1', COMPLETE)] })}
      />,
    );

    expect(screen.getByText('68.6')).toBeInTheDocument();
    expect(screen.getByText('61%')).toBeInTheDocument();
  });
});
