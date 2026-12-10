import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { DEFAULT_PS_MODEL, PS_DISCLAIMER, PS_PRISM_LABEL } from '@/modules/prism/model';
import { PRISM_CRITERIA } from '@/modules/prism/model/prism-criteria';

const store = vi.hoisted(() => ({
  prismProjects: [] as unknown[],
  portfolioSettings: { psModel: undefined as unknown },
  addPrismRaterWithScores: vi.fn(),
}));
vi.mock('@/composition/store', () => ({
  useStore: (selector: (state: typeof store) => unknown) => selector(store),
}));

import { AddAiRaterModal } from '../AddAiRaterModal';

store.portfolioSettings.psModel = DEFAULT_PS_MODEL;
const subFactorIds = PRISM_CRITERIA.flatMap((c) => c.subFactors.map((sf) => sf.id));

async function paste(scores: Record<string, number>) {
  render(<AddAiRaterModal open onOpenChange={() => {}} projectId="p1" evaluationId="e1" />);
  fireEvent.change(screen.getByRole('textbox', { name: /json/i }), {
    target: { value: JSON.stringify({ scores }) },
  });
  await screen.findByText(`${Object.keys(scores).length}/${subFactorIds.length} scores parsed`);
}

describe('AddAiRaterModal live Ps', () => {
  it('names its tab list', () => {
    render(<AddAiRaterModal open onOpenChange={() => {}} projectId="p1" evaluationId="e1" />);
    expect(screen.getByRole('tablist', { name: 'Entry method' })).toBeInTheDocument();
  });

  it('shows no Ps for a partial run: a missing sub-factor would count as 0', async () => {
    await paste({ [subFactorIds[0]!]: 8 });
    expect(screen.queryByText(/^Ps\b.*%$/)).toBeNull();
  });

  it('shows the PRISM Ps, named and with its disclaimer, once every sub-factor is scored', async () => {
    await paste(Object.fromEntries(subFactorIds.map((id) => [id, 8])));
    expect(screen.getByText(`${PS_PRISM_LABEL} 75.1%`)).toBeInTheDocument();
    expect(screen.getByText(PS_DISCLAIMER)).toBeInTheDocument();
  });
});

describe('AddAiRaterModal model (P-03)', () => {
  const full = Object.fromEntries(subFactorIds.map((id) => [id, 7]));

  it('keeps Add AI Rater disabled until the run names its model', async () => {
    await paste(full);
    const add = screen.getByRole('button', { name: 'Add AI Rater' });
    expect(add).toBeDisabled();
    fireEvent.change(screen.getByRole('combobox', { name: 'Model' }), { target: { value: '   ' } });
    expect(add).toBeDisabled();
    fireEvent.change(screen.getByRole('combobox', { name: 'Model' }), { target: { value: 'Claude' } });
    expect(add).toBeEnabled();
  });

  it("saves the model and names the run after it, counting the model's earlier runs", async () => {
    store.prismProjects = [
      {
        id: 'p1',
        prismEvaluations: [
          { id: 'e1', raters: [{ id: 'old', name: 'Claude run 1', type: 'ai-generated', model: 'Claude' }] },
        ],
      },
    ];
    await paste(full);
    fireEvent.change(screen.getByRole('combobox', { name: 'Model' }), { target: { value: 'claude' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add AI Rater' }));
    expect(store.addPrismRaterWithScores).toHaveBeenCalledWith(
      'p1',
      'e1',
      expect.objectContaining({ type: 'ai-generated', model: 'claude', name: 'claude run 2' }),
      expect.anything(),
    );
    store.prismProjects = [];
  });

  it('has no axe violations with the model field', async () => {
    await paste(full);
    expect(await axe(document.body)).toHaveNoViolations();
  });
});
