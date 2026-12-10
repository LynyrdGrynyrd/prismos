import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { axe } from 'vitest-axe';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_PS_MODEL } from '@/modules/prism/model';
import { calculateAllPrism } from '@/modules/prism/model/prism-calculator';
import { PRISM_CRITERIA } from '@/modules/prism/model/prism-criteria';
import type { PrismRater, PrismRaterScores } from '@/modules/projects/model';

// The chart prints its points (label|x|fill) and its reference lines (x).
vi.mock('recharts', async () => {
  const React = await import('react');
  return {
    ResponsiveContainer: ({ children }: { children: ReactNode }) => React.createElement('div', null, children),
    ScatterChart: ({ children }: { children: ReactNode }) => React.createElement('div', null, children),
    Scatter: ({ data }: { data: { key: string; label: string; x: number; fill: string }[] }) =>
      React.createElement('ol', { 'aria-label': 'points' },
        data.map((d) => React.createElement('li', { key: d.key, 'data-key': d.key }, `${d.label}|${d.x.toFixed(1)}|${d.fill}`))),
    ReferenceLine: ({ x }: { x: number }) => React.createElement('span', { 'data-testid': 'reference-line' }, x.toFixed(1)),
    Cell: () => null,
    LabelList: () => null,
    // The tooltip for a hovered Claude dot.
    Tooltip: ({ content }: { content?: (props: { active: boolean; payload: { payload: unknown }[] }) => ReactNode }) =>
      React.createElement('div', { 'data-testid': 'tooltip' },
        content?.({ active: true, payload: [{ payload: { key: 'claude', label: 'Claude', x: 62.5 } }] })),
    XAxis: () => null,
    YAxis: ({ dataKey, tickFormatter }: { dataKey: string; tickFormatter?: (key: string) => string }) =>
      React.createElement('span', { 'data-testid': 'y-axis' }, `${dataKey}:${tickFormatter?.('team') ?? ''}`),
    ZAxis: () => null,
  };
});

const store = vi.hoisted(() => ({ setPrismRaterModel: vi.fn() }));
vi.mock('@/composition/store', () => ({
  useStore: (selector: (state: typeof store) => unknown) => selector(store),
}));

import { AiJuryCard } from '../AiJuryCard';

function uniform(raterId: string, score: number): PrismRaterScores {
  return {
    raterId,
    criterionScores: PRISM_CRITERIA.map((c) => ({
      criterionId: c.id,
      subFactorScores: c.subFactors.map((sf) => ({ subFactorId: sf.id, score })),
    })),
  };
}

const team: PrismRater = { id: 'team', name: 'Team', type: 'human' };
const ai = (id: string, model?: string): PrismRater => ({ id, name: `${id} run`, type: 'ai-generated', ...(model && { model }) });

function renderJury(runs: [PrismRater, number][]) {
  const raters = [team, ...runs.map(([r]) => r)];
  const raterScores = [uniform('team', 8), ...runs.map(([r, total]) => uniform(r.id, total / 10))];
  const evaluation = { raters, raterScores, calculations: calculateAllPrism({ raters, raterScores }, DEFAULT_PS_MODEL) };
  return render(<AiJuryCard projectId="p1" evaluationId="e1" evaluation={evaluation} psModel={DEFAULT_PS_MODEL} />);
}

const CORE: [PrismRater, number][] = [
  [ai('claude', 'Claude'), 62.5],
  [ai('gemini', 'Gemini'), 67.5],
  [ai('perplexity', 'Perplexity Pro'), 61.8],
  [ai('deepseek', 'DeepSeek'), 72.5],
  [ai('chatgpt', 'ChatGPT'), 63.8],
];

describe('AiJuryCard (P-03, P-07)', () => {
  it("titles CORE's jury by its consensus and the team gap, and marks DeepSeek outside the band", () => {
    renderJury(CORE);
    expect(screen.getByRole('heading', { name: 'AI Consensus 63.9, 16.1 Below the Team' })).toBeInTheDocument();
    const points = within(screen.getByRole('list', { name: 'points' })).getAllByRole('listitem').map((li) => li.textContent);
    expect(points).toContain('DeepSeek|72.5|var(--viz-warning)');
    expect(points).toContain('Claude|62.5|var(--viz-context)');
    expect(points).toContain('Team|80.0|var(--viz-emphasis)');
    const deepSeekRow = screen.getByRole('row', { name: /^DeepSeek/ });
    expect(within(deepSeekRow).getByText('Outside band')).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /^Consensus/ })).toHaveTextContent('63.9');
  });

  it('draws the 65-point gate cut-off and the consensus as reference lines', () => {
    renderJury(CORE);
    expect(screen.getAllByTestId('reference-line').map((el) => el.textContent)).toEqual(['65.0', '63.9']);
  });

  it('says so when the models disagree, with a warning icon and no average', () => {
    renderJury([
      [ai('claude', 'Claude'), 60],
      [ai('deepseek', 'DeepSeek'), 74],
    ]);
    expect(screen.getByRole('heading', { name: 'No AI Consensus: Models 14 Points Apart' })).toBeInTheDocument();
    const row = screen.getByRole('row', { name: /^Consensus/ });
    expect(row).toHaveTextContent('No consensus');
    expect(within(row).getByRole('img', { name: 'Warning' })).toBeInTheDocument();
    expect(screen.getAllByTestId('reference-line').map((el) => el.textContent)).toEqual(['65.0']);
  });

  it('lists a run saved without a model as out of the jury, and records its model', () => {
    renderJury([
      [ai('claude', 'Claude'), 62],
      [ai('legacy'), 70],
    ]);
    const row = screen.getByRole('row', { name: /^legacy run/ });
    expect(row).toHaveTextContent('Not in jury: model not recorded');
    fireEvent.change(within(row).getByRole('combobox', { name: 'Model for legacy run' }), { target: { value: 'Gemini' } });
    fireEvent.click(within(row).getByRole('button', { name: 'Set model' }));
    expect(store.setPrismRaterModel).toHaveBeenCalledWith('p1', 'e1', 'legacy', 'Gemini');
  });

  it('counts AI runs that are not in the jury in its title', () => {
    renderJury([[ai('legacy'), 70]]);
    expect(screen.getByRole('heading', { name: '1 AI Run, None in the Jury Yet' })).toBeInTheDocument();
  });

  it("names the hovered model and its total in the tooltip", () => {
    renderJury(CORE);
    expect(screen.getByTestId('tooltip')).toHaveTextContent('Claude: 62.5');
  });

  it('keeps a model named "Team" on its own row, apart from the team', () => {
    renderJury([[ai('t', 'Team'), 62], [ai('claude', 'Claude'), 63]]);
    const keys = within(screen.getByRole('list', { name: 'points' })).getAllByRole('listitem').map((li) => li.dataset['key']);
    expect(new Set(keys).size).toBe(keys.length);
    expect(screen.getByTestId('y-axis')).toHaveTextContent('key:Team');
  });

  it('needs two models before it is a jury', () => {
    renderJury([[ai('claude', 'Claude'), 62]]);
    expect(screen.getByRole('heading', { name: '1 Model So Far: A Jury Needs 2' })).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = renderJury(CORE);
    expect(await axe(container)).toHaveNoViolations();
  });
});
