import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useReducer, type ReactNode } from 'react';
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
  viewerRole: null,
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
  return render(<GroupScoringPanel projectId="p1" evaluationId="e1" onAddRater={() => null} onOpenCard={() => {}} />);
}

const human = (id: string): PrismRater => ({ id, name: id, type: 'human' });
const model = (id: string, name: string): PrismRater => ({ id, name: `${name} run 1`, type: 'ai-generated', model: name });

describe('GroupScoringPanel (P-03)', () => {
  it("measures agreement among team raters only, and compares the AI jury's consensus with the team", async () => {
    const { container } = renderPanel([[human('ana'), 8], [human('ben'), 5], [model('c', 'Claude'), 6], [model('g', 'Gemini'), 6]]);

    expect(screen.getByText('Mean of 2 raters')).toBeInTheDocument();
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
    expect(screen.getByText(/^Ps approximation from examples Cooper published/)).toBeInTheDocument();
  });

  it('asks for a second team rater before showing agreement, and hides the per-criterion gaps without a consensus', () => {
    renderPanel([[human('ana'), 8], [model('c', 'Claude'), 6]]);

    expect(screen.getByText('1 of 1 finished')).toBeInTheDocument();
    expect(screen.getByText('Needs a second rater')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Consensus Quality' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '1 Model So Far: A Jury Needs 2' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Product Advantage' })).not.toBeInTheDocument();
  });

  it('titles its sections as h2s ahead of the chart titles, so headings keep their order (B-19)', () => {
    renderPanel([[human('ana'), 8], [human('ben'), 5], [model('c', 'Claude'), 6], [model('g', 'Gemini'), 6]]);
    const levels = screen.getAllByRole('heading').map((h) => Number(h.tagName.slice(1)));
    expect(levels[0]).toBe(2);
    expect(levels.every((level, i) => i === 0 || level <= levels[i - 1]! + 1)).toBe(true);
    expect(screen.getByRole('heading', { level: 2, name: 'Consensus Quality' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Per-Rater Scores' })).toBeInTheDocument();
  });

  it('asks before removing an AI run, from a 24px button, then focuses Add AI Rater (B-16)', async () => {
    const user = userEvent.setup();
    const { unmount } = renderPanel([[human('ana'), 8], [model('c', 'Claude'), 6], [model('g', 'Gemini'), 6]]);
    unmount();
    // The store saves the removal and the panel re-renders, as it does on the page.
    let refresh = () => {};
    function Live() {
      const [, tick] = useReducer((n: number) => n + 1, 0);
      refresh = tick;
      return <GroupScoringPanel projectId="p1" evaluationId="e1" onAddRater={() => null} onOpenCard={() => {}} />;
    }
    store.removePrismRater.mockImplementationOnce((_projectId: string, _evaluationId: string, raterId: string) => {
      store.prismProjects = store.prismProjects.map((p) => ({
        ...p,
        prismEvaluations: p.prismEvaluations.map((e) => ({ ...e, raters: e.raters.filter((r) => r.id !== raterId) })),
      }));
      refresh();
    });
    render(<Live />);

    const remove = screen.getByRole('button', { name: 'Remove Claude run 1' });
    expect(remove).toHaveClass('h-6', 'w-6');
    await user.click(remove);
    const dialog = await screen.findByRole('alertdialog', { name: 'Remove Claude run 1 and its scores?' });
    expect(store.removePrismRater).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(store.removePrismRater).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Remove Claude run 1' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove Rater' }));
    expect(store.removePrismRater).toHaveBeenCalledWith('p1', 'e1', 'c');
    expect(screen.queryByRole('button', { name: 'Remove Claude run 1' })).toBeNull();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add AI Rater' })).toHaveFocus());
  });
});
