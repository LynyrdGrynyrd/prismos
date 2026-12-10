import { render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { axe } from 'vitest-axe';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_PS_MODEL } from '@/modules/prism/model';
import { calculateAllPrism } from '@/modules/prism/model/prism-calculator';
import { PRISM_CRITERIA } from '@/modules/prism/model/prism-criteria';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { PrismProject, PrismRater, PrismRaterScores } from '@/modules/projects/model';

vi.mock('recharts', async () => {
  const React = await import('react');
  const Pass = ({ children }: { children?: ReactNode }) => React.createElement('div', null, children);
  const Nothing = () => null;
  return {
    ResponsiveContainer: Pass, ScatterChart: Pass, Scatter: Nothing, ReferenceLine: Nothing, Cell: Nothing,
    LabelList: Nothing, Tooltip: Nothing, XAxis: Nothing, YAxis: Nothing, ZAxis: Nothing,
  };
});

const store = vi.hoisted(() => ({
  prismProjects: [] as PrismProject[],
  portfolioSettings: { psModel: undefined as unknown },
  removePrismRater: vi.fn(),
  setPrismRaterModel: vi.fn(),
}));
vi.mock('@/composition/store', () => ({
  useStore: (selector: (state: typeof store) => unknown) => selector(store),
}));

import { GroupScoringPanel } from '../GroupScoringPanel';

function uniform(raterId: string, score: number): PrismRaterScores {
  return {
    raterId,
    criterionScores: PRISM_CRITERIA.map((c) => ({
      criterionId: c.id,
      subFactorScores: c.subFactors.map((sf) => ({ subFactorId: sf.id, score })),
    })),
  };
}

/** Each run: a rater, its score on every sub-factor, and how many criteria it scored (7 if left out). */
function renderPanel(runs: [PrismRater, number, number?][]) {
  const raters = runs.map(([r]) => r);
  const raterScores = runs.map(([r, score, criteria = 7]) => ({ ...uniform(r.id, score), criterionScores: uniform(r.id, score).criterionScores.slice(0, criteria) }));
  store.portfolioSettings.psModel = DEFAULT_PS_MODEL;
  store.prismProjects = [
    makeProject({
      id: 'p1',
      prismEvaluations: [{
        id: 'e1', projectId: 'p1', name: 'Gate 3', mode: 'group', raters, raterScores,
        calculations: calculateAllPrism({ raters, raterScores }, DEFAULT_PS_MODEL),
        createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
      }],
    }),
  ];
  return render(<GroupScoringPanel projectId="p1" evaluationId="e1" />);
}

const human = (id: string): PrismRater => ({ id, name: id, type: 'human' });
const model = (id: string, name: string): PrismRater => ({ id, name: `${name} run 1`, type: 'ai-generated', model: name });

describe('GroupScoringPanel (P-03)', () => {
  it("measures agreement among team raters only, and compares the AI jury's consensus with the team", async () => {
    const { container } = renderPanel([[human('ana'), 8], [human('ben'), 5], [model('c', 'Claude'), 6], [model('g', 'Gemini'), 6]]);

    expect(screen.getByText('n=2 team raters')).toBeInTheDocument();
    // Humans only: 8 and 5 give σ 2.12. With the two AI runs it would be 1.26.
    expect(screen.getByText('PA').parentElement).toHaveTextContent('σ=2.12');
    expect(screen.getByRole('heading', { name: 'AI Consensus 60.0, 5.0 Below the Team' })).toBeInTheDocument();
    expect(within(screen.getByRole('group', { name: 'Product Advantage' })).getByText(/Gap \+0\.5/)).toBeInTheDocument();
    expect(screen.queryByText(/Human vs AI|do NOT average/i)).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('shows no total or Ps for a rater who has not scored every sub-factor (AGENTS: no Ps for a partial scorecard)', () => {
    renderPanel([[human('ana'), 8], [model('c', 'Claude'), 6, 6]]);
    expect(screen.getByRole('button', { name: /^Claude run 1/ })).toHaveTextContent('Claude run 16 of 7 scored');
    expect(screen.getByRole('button', { name: /^ana/ })).toHaveTextContent('Total 80.0');
    expect(screen.getByText(/^Ps approximation based on published validation data/)).toBeInTheDocument();
  });

  it('asks for a second team rater before showing agreement, and hides the per-criterion gaps without a consensus', () => {
    renderPanel([[human('ana'), 8], [model('c', 'Claude'), 6]]);

    expect(screen.getByText('n=1 team rater')).toBeInTheDocument();
    expect(screen.getByText('Needs 2 team raters')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '1 Model So Far: A Jury Needs 2' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Product Advantage' })).not.toBeInTheDocument();
  });
});
