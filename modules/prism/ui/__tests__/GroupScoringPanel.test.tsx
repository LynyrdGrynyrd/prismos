import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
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
/** The cells of one row of Scores by Rater. */
const row = (name: RegExp) =>
  within(within(screen.getByRole('region', { name: 'Scores by rater' })).getByRole('row', { name })).getAllByRole('cell').map((cell) => cell.textContent);
const model = (id: string, name: string): PrismRater => ({ id, name: `${name} run 1`, type: 'ai-generated', model: name });

describe('GroupScoringPanel', () => {
  it("measures agreement among team raters only, and compares the AI jury's consensus with the team", async () => {
    const { container } = renderPanel([[human('ana'), 8], [human('ben'), 5], [model('c', 'Claude'), 6], [model('g', 'Gemini'), 6]]);

    expect(screen.getByText('Mean of 2 raters')).toBeInTheDocument();
    // Humans only: 8 and 5 spread by 1.50. With the two AI runs it would be 1.09.
    expect(row(/^Product Advantage/)).toEqual(['8.0', '5.0', '6.0', '6.0', '1.50']);
    expect(screen.getByRole('heading', { name: 'AI Consensus 60.0, 5.0 Below the Team' })).toBeInTheDocument();
    expect(within(screen.getByRole('group', { name: 'Product Advantage' })).getByText(/Gap \+0\.5/)).toBeInTheDocument();
    expect(screen.queryByText(/Human vs AI|do NOT average/i)).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('shows no total or Ps for a rater who has not scored every sub-factor (AGENTS: no Ps for a partial scorecard)', () => {
    renderPanel([[human('ana'), 8], [model('c', 'Claude'), 6, 6]]);
    expect(row(/^Total of 100/)).toEqual(['80.0', '6 of 7 scored', '—']);
    expect(row(/^Ps \(PRISM estimate\)/)).toEqual(['75%', '—', '—']);
    expect(within(screen.getByRole('region', { name: 'Scores by rater' }).parentElement!).getByText(/Ps approximation from examples Cooper published/)).toBeInTheDocument();
  });

  it('marks totals on both sides of 65, though no single criterion spreads far, and leaves AI runs out', () => {
    renderPanel([[human('ana'), 7], [human('ben'), 6]]);
    const total = () => within(screen.getByRole('region', { name: 'Scores by rater' })).getByRole('row', { name: /^Total of 100/ });
    expect(row(/^Total of 100/)).toEqual(['70.0', '60.0', '5.00']);
    expect(within(total()).getByText('Debate')).toBeInTheDocument();
    expect(screen.getAllByText('Debate')).toHaveLength(1);
    cleanup();

    renderPanel([[human('ana'), 7], [human('ben'), 8], [model('c', 'Claude'), 5]]);
    expect(row(/^Total of 100/)).toEqual(['70.0', '80.0', '50.0', '5.00']);
    expect(screen.queryByText('Debate')).toBeNull();
  });

  it('asks for a second team rater before showing agreement, and hides the per-criterion gaps without a consensus', () => {
    renderPanel([[human('ana'), 8], [model('c', 'Claude'), 6]]);

    expect(screen.getByText('1 of 1 finished')).toBeInTheDocument();
    expect(screen.getByText('Needs a second rater')).toBeInTheDocument();
    expect(row(/^Product Advantage/)).toEqual(['8.0', '6.0', '—']);
    expect(screen.getByRole('heading', { name: '1 Model So Far: A Jury Needs 2' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Product Advantage' })).not.toBeInTheDocument();
  });

  it('titles its sections as h2s ahead of the chart titles, so headings keep their order', () => {
    renderPanel([[human('ana'), 8], [human('ben'), 5], [model('c', 'Claude'), 6], [model('g', 'Gemini'), 6]]);
    const levels = screen.getAllByRole('heading').map((h) => Number(h.tagName.slice(1)));
    expect(levels[0]).toBe(2);
    expect(levels.every((level, i) => i === 0 || level <= levels[i - 1]! + 1)).toBe(true);
    expect(screen.getByRole('heading', { level: 2, name: 'Scores by Rater' })).toBeInTheDocument();
  });

  it('puts people first, then AI runs, then the spread, and marks the rows to debate in icon and word', async () => {
    const { container } = renderPanel([[model('c', 'Claude'), 6], [human('ana'), 9], [human('ben'), 5]]);
    const table = within(screen.getByRole('region', { name: 'Scores by rater' }));
    expect(table.getAllByRole('columnheader').map((head) => head.textContent)).toEqual(['Criterion', 'ana', 'ben', 'Claude run 1', 'Team spread (SD)']);
    const debates = table.getAllByText('Debate');
    // Seven criteria, and totals of 90 and 50.
    expect(debates).toHaveLength(8);
    for (const mark of debates) expect(mark.querySelector('svg')).not.toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('leaves the AI comparison out until there is an AI run', () => {
    const { unmount } = renderPanel([[human('ana'), 8], [human('ben'), 5]]);
    expect(screen.queryByRole('region', { name: 'AI jury runs' })).toBeNull();
    unmount();
    renderPanel([[human('ana'), 8], [model('c', 'Claude'), 6]]);
    expect(screen.getByRole('region', { name: 'AI jury runs' })).toBeInTheDocument();
  });

  it('asks before removing an AI run, from a 24px button, then focuses Add AI Rater', async () => {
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
