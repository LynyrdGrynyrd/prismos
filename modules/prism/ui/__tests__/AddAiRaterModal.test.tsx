import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_PS_MODEL, PS_DISCLAIMER, PS_PRISM_LABEL } from '@/modules/prism/model';
import { PRISM_CRITERIA } from '@/modules/prism/model/prism-criteria';

const store = vi.hoisted(() => ({
  prismProjects: [] as unknown[],
  portfolioSettings: { psModel: undefined as unknown },
  addPrismRaterWithScores: () => {},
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
