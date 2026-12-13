import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { PrismProject, Stage1Research } from '@/modules/projects/model';

const store = vi.hoisted(() => ({ saveStage1Finding: vi.fn((..._args: unknown[]) => true) }));
const toast = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));
vi.mock('@/composition/store', () => ({
  useStore: (selector: (state: typeof store) => unknown) => selector(store),
}));

import { Stage1ResearchPanel } from '../Stage1ResearchPanel';

function project(stage1?: Stage1Research): PrismProject {
  const base = makeProject({ id: 'p1' });
  return {
    ...base,
    prismEvaluations: [
      {
        id: 'e1',
        projectId: base.id,
        name: 'Gate 3 Review',
        mode: 'individual',
        raters: [],
        raterScores: [],
        calculations: { mainScores: {}, scoredCriteria: 0, totalScore: null, ps: null, psModel: 'lookup' },
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
        ...(stage1 === undefined ? {} : { stage1 }),
      },
    ],
  };
}

const step = (name: string) => within(screen.getAllByRole('listitem').find((item) => item.textContent?.includes(name))!);
const drafted = { pasted: 'AI: big market', reviewed: 'Served market about $300M', reviewedAt: null };

describe('Stage1ResearchPanel (P-06)', () => {
  afterEach(() => {
    store.saveStage1Finding.mockClear();
    toast.error.mockClear();
  });

  it('opens on the first step only: the later ones are locked, and nothing is reviewed yet', async () => {
    // In the app the panel sits in the prompt dialog; here a main landmark stands in for it.
    render(<main><Stage1ResearchPanel project={project()} evaluationId="e1" /></main>);
    expect(step('1. Market').getByRole('button', { name: 'Copy prompt: Market' })).toBeEnabled();
    expect(step('1. Market').getByRole('checkbox', { name: 'Reviewed by the team' })).toBeDisabled();
    for (const [name, label] of [['2. Customer voice', 'Customer voice'], ['3. Technical', 'Technical'], ['4. Supply', 'Supply']] as const) {
      expect(step(name).getByRole('button', { name: `Copy prompt: ${label}` })).toBeDisabled();
      expect(step(name).getByText('Locked')).toBeVisible();
    }
    expect(await axe(document.body)).toHaveNoViolations();
  });

  it("keeps the next step's Copy disabled until the team ticks the findings, by keyboard", async () => {
    const user = userEvent.setup();
    render(<Stage1ResearchPanel project={project({ market: drafted })} evaluationId="e1" />);
    expect(step('2. Customer voice').getByRole('button', { name: 'Copy prompt: Customer voice' })).toBeDisabled();

    step('1. Market').getByRole('checkbox', { name: 'Reviewed by the team' }).focus();
    await user.keyboard(' ');
    expect(store.saveStage1Finding).toHaveBeenCalledWith('p1', 'e1', 'market', { ...drafted, reviewedAt: expect.any(String) });
  });

  it("unlocks the next step once ticked, and its prompt carries the team's findings", async () => {
    const user = userEvent.setup();
    render(<Stage1ResearchPanel project={project({ market: { ...drafted, reviewedAt: '2026-12-13T09:00:00.000Z' } })} evaluationId="e1" />);
    expect(step('1. Market').getByText('Reviewed')).toBeVisible();

    await user.click(step('2. Customer voice').getByRole('button', { name: 'Copy prompt: Customer voice' }));
    // userEvent.setup() puts its own clipboard in place, so read the copy back from it.
    await waitFor(() => expect(step('2. Customer voice').getByRole('button', { name: 'Copied: Customer voice' })).toBeVisible());
    const copied = await navigator.clipboard.readText();
    expect(copied).toContain('Voice of the Customer (Cooper & Brem 2026, Table 1, task 7)');
    expect(copied).toContain('Served market about $300M');
    expect(copied).not.toContain('AI: big market');
  });

  it('saves the pasted answer as it is typed', async () => {
    const user = userEvent.setup();
    render(<Stage1ResearchPanel project={project()} evaluationId="e1" />);
    await user.type(step('1. Market').getByLabelText('AI answer'), 'A');
    expect(store.saveStage1Finding).toHaveBeenLastCalledWith('p1', 'e1', 'market', { pasted: 'A', reviewed: '', reviewedAt: null });
  });

  it('takes the tick off when the reviewed findings are emptied', async () => {
    const user = userEvent.setup();
    render(<Stage1ResearchPanel project={project({ market: { ...drafted, reviewed: 'X', reviewedAt: '2026-12-13T09:00:00.000Z' } })} evaluationId="e1" />);
    await user.clear(step('1. Market').getByLabelText('Reviewed findings'));
    expect(store.saveStage1Finding).toHaveBeenLastCalledWith('p1', 'e1', 'market', { ...drafted, reviewed: '', reviewedAt: null });
  });

  it('refuses a paste over the limit with a message, rather than cutting it silently', async () => {
    store.saveStage1Finding.mockReturnValueOnce(false);
    const user = userEvent.setup();
    render(<Stage1ResearchPanel project={project()} evaluationId="e1" />);
    await user.click(step('1. Market').getByLabelText('AI answer'));
    await user.paste('x'.repeat(20_001));
    expect(store.saveStage1Finding).toHaveBeenLastCalledWith('p1', 'e1', 'market', { pasted: 'x'.repeat(20_001), reviewed: '', reviewedAt: null });
    expect(toast.error).toHaveBeenCalledWith('Market not saved: an AI answer takes up to 20,000 characters, reviewed findings up to 10,000.');
  });

  it('shows a reviewed step after an unticked one as locked, since its findings no longer count', () => {
    render(
      <Stage1ResearchPanel
        project={project({ customerVoice: { pasted: '', reviewed: 'Personae', reviewedAt: '2026-12-13T09:00:00.000Z' } })}
        evaluationId="e1"
      />,
    );
    expect(step('2. Customer voice').getByText('Locked')).toBeVisible();
    expect(step('2. Customer voice').queryByText('Reviewed')).toBeNull();
  });
});
