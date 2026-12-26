import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { axe } from 'vitest-axe';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { DEFAULT_PS_MODEL } from '@/modules/prism/model';
import { calculateAiJury } from '@/modules/prism/model/ai-jury';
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

const store = vi.hoisted(() => ({
  setPrismRaterModel: vi.fn(),
  updatePrismProject: vi.fn(),
  viewerRole: null as string | null,
  prismProjects: [] as { id: string; risks?: { title: string }[] }[],
}));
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
  return render(<AiJuryCard projectId="p1" evaluationId="e1" evaluation={evaluation} jury={calculateAiJury(evaluation, DEFAULT_PS_MODEL)} psModel={DEFAULT_PS_MODEL} />);
}

const CORE: [PrismRater, number][] = [
  [ai('claude', 'Claude'), 62.5],
  [ai('gemini', 'Gemini'), 67.5],
  [ai('perplexity', 'Perplexity Pro'), 61.8],
  [ai('deepseek', 'DeepSeek'), 72.5],
  [ai('chatgpt', 'ChatGPT'), 63.8],
];

describe('AiJuryCard', () => {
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
    // Typed and not saved: a colleague's change must not take the form away (composition/providers/watch-team.ts).
    expect(row.querySelector('[data-editing="true"]')).not.toBeNull();
    fireEvent.click(within(row).getByRole('button', { name: 'Set model' }));
    expect(store.setPrismRaterModel).toHaveBeenCalledWith('p1', 'e1', 'legacy', 'Gemini');
  });

  it('does not offer an evaluator to name the model of a run that is not theirs', () => {
    store.viewerRole = 'evaluator';
    onTestFinished(() => {
      store.viewerRole = null;
    });
    renderJury([[ai('legacy'), 70]]);
    expect(screen.getByRole('row', { name: /^legacy run/ })).toHaveTextContent('Not in jury: model not recorded');
    expect(screen.queryByRole('button', { name: 'Set model' })).toBeNull();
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

  it('scrolls the runs table in a region the keyboard can reach', () => {
    renderJury(CORE);
    const region = screen.getByRole('region', { name: 'AI jury runs' });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(region).toHaveClass('overflow-x-auto');
    expect(within(region).getByRole('columnheader', { name: 'Stated SD' })).toBeInTheDocument();
    // The Table's own overflow wrapper must not scroll inside it, or the focusable region never does.
    expect(region).toHaveClass('[&>div]:overflow-visible');
  });
});

describe('AiJuryCard audit trail', () => {
  const prompt = { id: 'p1', kind: 'prism-score' as const, version: 'prism-score/2', text: 'Prompt version: prism-score/2\n\nScore this project.', copiedAt: '2026-12-11T09:00:00.000Z' };
  const pasted = (rater: PrismRater, promptId: string | null): PrismRater => ({
    ...rater,
    aiRun: { source: 'paste', promptId, promptVersion: promptId ? 'prism-score/2' : null, pastedAt: '2026-12-11T10:00:00.000Z', rawOutput: '{"scores":{"PA1":7}}' },
  });

  function renderWithRuns() {
    const runs: [PrismRater, number][] = [
      [pasted(ai('claude', 'Claude'), 'p1'), 62.5],
      [pasted(ai('gemini', 'Gemini'), null), 67.5],
      [ai('chatgpt', 'ChatGPT'), 63.8],
      [{ ...ai('mistral', 'Mistral'), aiRun: { source: 'manual', promptId: null, promptVersion: null, pastedAt: '2026-12-11T10:00:00.000Z' } }, 64.0],
    ];
    const raters = [team, ...runs.map(([r]) => r)];
    const raterScores = [uniform('team', 8), ...runs.map(([r, total]) => uniform(r.id, total / 10))];
    const evaluation = { raters, raterScores, prompts: [prompt], calculations: calculateAllPrism({ raters, raterScores }, DEFAULT_PS_MODEL) };
    return render(<AiJuryCard projectId="p1" evaluationId="e1" evaluation={evaluation} jury={calculateAiJury(evaluation, DEFAULT_PS_MODEL)} psModel={DEFAULT_PS_MODEL} />);
  }

  const row = (model: string) => screen.getAllByRole('row').find((r) => within(r).queryByText(model, { exact: true }))!;

  it('shows when each run was pasted, and a dash for a run saved before the audit trail', () => {
    renderWithRuns();
    expect(screen.getByRole('columnheader', { name: 'Pasted' })).toBeInTheDocument();
    expect(within(row('Claude')).getByText('Dec 11, 2026')).toBeInTheDocument();
    expect(within(row('ChatGPT')).queryByRole('button', { name: /View/ })).not.toBeInTheDocument();
    // Entered by hand: nothing was pasted.
    expect(within(row('Mistral')).getByText('Entered Dec 11, 2026')).toBeInTheDocument();
    expect(within(row('Mistral')).queryByRole('button', { name: /View/ })).not.toBeInTheDocument();
  });

  it('shows the stored prompt a run answered, read-only, with its version', async () => {
    const { container } = renderWithRuns();
    fireEvent.click(within(row('Claude')).getByRole('button', { name: 'View prompt for Claude' }));
    const dialog = await screen.findByRole('dialog', { name: 'Prompt answered by Claude' });
    expect(within(dialog).getByText(/Score this project\./)).toBeInTheDocument();
    expect(within(dialog).getAllByText(/prism-score\/2/).length).toBeGreaterThan(0);
    expect(within(dialog).queryByRole('textbox')).not.toBeInTheDocument();
    expect(await axe(container.ownerDocument.body)).toHaveNoViolations();
  });

  it('hands focus back to the button that opened a prompt', async () => {
    const user = userEvent.setup();
    renderWithRuns();
    const opener = screen.getByRole('button', { name: 'View prompt for Claude' });
    await user.click(opener);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it('shows the pasted output, and offers no prompt for a run that answered none', async () => {
    renderWithRuns();
    expect(within(row('Gemini')).queryByRole('button', { name: /View prompt/ })).not.toBeInTheDocument();
    fireEvent.click(within(row('Gemini')).getByRole('button', { name: 'View pasted output for Gemini' }));
    const dialog = await screen.findByRole('dialog', { name: 'Output pasted from Gemini' });
    expect(within(dialog).getByText('{"scores":{"PA1":7}}')).toBeInTheDocument();
  });
});

describe('AiJuryCard AI-PRISM output', () => {
  const output = {
    factorSd: { PA: 1.2 },
    totalSd: 6.5,
    reasoning: { PA1: 'Clear advantage.' },
    strengths: ['Strong technical lead'],
    bearCase: 'The incumbent matches the price within a year.',
    risks: [{ risk: 'Scale-up yield', likelihood: 'medium' as const, impact: 'high' as const, mitigation: 'Pilot run first.' }],
    nextSteps: ['Run the pilot batch'],
    recommendation: 'Go, with the pilot batch as a condition.',
  };
  const claude: PrismRater = {
    ...ai('claude', 'Claude'),
    aiRun: { source: 'paste', promptId: null, promptVersion: null, pastedAt: '2026-12-11T10:00:00.000Z', rawOutput: '{}', output },
  };
  const runs: [PrismRater, number][] = [[claude, 62.5], [ai('gemini', 'Gemini'), 67.5]];
  // The innermost row: the details row holds the tables inside it.
  const row = (name: string) => screen.getAllByRole('row').findLast((r) => within(r).queryByText(name, { exact: true }))!;

  it('states the run SD, and offers details only for a run that kept its output', () => {
    renderJury(runs);
    expect(screen.getByRole('columnheader', { name: 'Stated SD' })).toBeInTheDocument();
    expect(within(row('Claude')).getByText('±6.5')).toBeInTheDocument();
    expect(within(row('Gemini')).queryByRole('button', { name: 'Gemini' })).not.toBeInTheDocument();
  });

  it('shows a run an agent sent, by whom it came, with its reasoning and no pasted output', async () => {
    const sent: PrismRater = { ...ai('sent', 'Claude'), aiRun: { source: 'agent', promptId: null, promptVersion: 'prism-score/6', pastedAt: '2026-12-11T10:00:00.000Z', output } };
    renderJury([[sent, 62.5], [ai('gemini', 'Gemini'), 67.5]]);
    expect(within(row('Claude')).getByText('Sent by an agent Dec 11, 2026')).toBeInTheDocument();
    expect(within(row('Claude')).queryByRole('button', { name: /View/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Claude' }));
    expect(screen.getByText('Clear advantage.')).toBeInTheDocument();
    expect(screen.getByText(output.bearCase)).toBeInTheDocument();
  });

  it('opens by keyboard: scores with stated SDs, reasoning, bear case, risk register, next steps', async () => {
    const user = userEvent.setup();
    const { container } = renderJury(runs);
    const toggle = screen.getByRole('button', { name: 'Claude' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(output.bearCase)).not.toBeInTheDocument();

    toggle.focus();
    await user.keyboard('{Enter}');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const details = document.getElementById(toggle.getAttribute('aria-controls')!)!;
    expect(within(row('Product Advantage')).getByText('±1.2')).toBeInTheDocument();
    expect(within(row('Market Attractiveness')).getAllByText('—')).toHaveLength(1);
    expect(within(details).getByText('Clear advantage.')).toBeInTheDocument();
    expect(within(details).getByText(output.bearCase)).toBeInTheDocument();
    const risk = row('Scale-up yield');
    expect(within(risk).getByText('Medium')).toBeInTheDocument();
    expect(within(risk).getByText('High')).toBeInTheDocument();
    expect(within(risk).getByText('Pilot run first.')).toBeInTheDocument();
    expect(within(details).getByText('Strong technical lead')).toBeInTheDocument();
    expect(within(details).getByText('Run the pilot batch')).toBeInTheDocument();
    expect(within(details).getByText(output.recommendation)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await user.keyboard(' ');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(output.bearCase)).not.toBeInTheDocument();
  });

  it("adds a run's risk to the project's register as an open risk under Other", async () => {
    const user = userEvent.setup();
    store.prismProjects = [{ id: 'p1' }];
    store.updatePrismProject.mockClear();
    renderJury(runs);

    await user.click(screen.getByRole('button', { name: 'Claude' }));
    await user.click(within(row('Scale-up yield')).getByRole('button', { name: 'Add Scale-up yield to the register' }));

    expect(store.updatePrismProject).toHaveBeenCalledWith('p1', {
      risks: [{
        id: expect.any(String),
        title: 'Scale-up yield',
        category: 'other',
        likelihood: 'medium',
        impact: 'high',
        mitigation: 'Pilot run first.',
        status: 'open',
        createdAt: expect.any(String),
      }],
    });
  });

  it('moves focus to "In register" once the risk is added, not to the page', async () => {
    const user = userEvent.setup();
    store.prismProjects = [{ id: 'p1' }];
    store.updatePrismProject.mockImplementation((id: string, patch: { risks: { title: string }[] }) => {
      store.prismProjects = [{ id, ...patch }];
    });
    try {
      renderJury(runs);
      await user.click(screen.getByRole('button', { name: 'Claude' }));
      await user.click(within(row('Scale-up yield')).getByRole('button', { name: 'Add Scale-up yield to the register' }));

      expect(within(row('Scale-up yield')).getByText('In register')).toHaveFocus();
    } finally {
      store.updatePrismProject.mockReset();
    }
  });

  it('marks a risk already in the register, with no Add', async () => {
    const user = userEvent.setup();
    store.prismProjects = [{ id: 'p1', risks: [{ title: 'Scale-up yield' }] }];
    renderJury(runs);

    await user.click(screen.getByRole('button', { name: 'Claude' }));
    expect(within(row('Scale-up yield')).getByText('In register')).toBeInTheDocument();
    expect(within(row('Scale-up yield')).queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('AiJuryCard open runs', () => {
  it('keeps a run open when a newer run of its model supersedes it', () => {
    const output = { bearCase: 'The incumbent matches the price.' };
    const claude: PrismRater = { ...ai('claude', 'Claude'), aiRun: { source: 'paste', promptId: null, promptVersion: null, pastedAt: '2026-12-11T10:00:00.000Z', output } };
    const build = (runs: [PrismRater, number][]) => {
      const raters = [team, ...runs.map(([r]) => r)];
      const raterScores = [uniform('team', 8), ...runs.map(([r, total]) => uniform(r.id, total / 10))];
      return { raters, raterScores, calculations: calculateAllPrism({ raters, raterScores }, DEFAULT_PS_MODEL) };
    };
    const first = build([[claude, 62.5], [ai('gemini', 'Gemini'), 67.5]]);
    const { rerender } = render(
      <AiJuryCard projectId="p1" evaluationId="e1" evaluation={first} jury={calculateAiJury(first, DEFAULT_PS_MODEL)} psModel={DEFAULT_PS_MODEL} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Claude' }));
    expect(screen.getByText(output.bearCase)).toBeInTheDocument();

    const second = build([[claude, 62.5], [ai('gemini', 'Gemini'), 67.5], [ai('claude-2', 'Claude'), 64.0]]);
    rerender(
      <AiJuryCard projectId="p1" evaluationId="e1" evaluation={second} jury={calculateAiJury(second, DEFAULT_PS_MODEL)} psModel={DEFAULT_PS_MODEL} />,
    );
    expect(screen.getByRole('button', { name: 'claude run' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(output.bearCase)).toBeInTheDocument();
  });
});
