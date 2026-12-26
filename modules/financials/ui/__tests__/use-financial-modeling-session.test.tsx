import { renderHook, act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import type { GroupEstimate } from '@/modules/financials/model';
import type { PrismProject } from '@/modules/projects/model';

import { useFinancialModelingSession } from '../use-financial-modeling-session';

const ZERO_FINANCIALS = {
  devCost: 100,
  commercializationCost: 200,
  validationCost: 300,
  feasibilityCost: 400,
  discountRate: 0.05,
  cashFlows: [{ year: 1, amount: 1_000 }],
  probabilityFeasibilitySuccess: 0.8,
  probabilityDevelopmentSuccess: 0.7,
  probabilityValidationSuccess: 0.6,
  probabilityCommercialSuccess: 0.5,
  resourcesRemaining: 100_000,
  resourcesRemainingUnit: 'dollars' as const,
  pv: 0,
  ecv: 0,
  probabilityTechnicalSuccess: 0.42,
  probabilityOverallSuccess: 0.21,
};

const BASE_PROJECT: PrismProject = {
  id: 'proj-fin-1',
  portfolioId: 'portfolio-1',
  name: 'Financial Buffer Test Project',
  description: 'Used for financial modeling session tests',
  stage: 'development',
  gateNumber: 3,
  innovationType: 'adjacent',
  status: 'active',
  trl: 5,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'CTO',
  lead: 'PM One',
  teamMembers: [],
  stakeholders: [],
  prismEvaluations: [],
  financials: ZERO_FINANCIALS,
  tags: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('useFinancialModelingSession', () => {
  beforeEach(() => {
    useStore.setState({
      prismProjects: [BASE_PROJECT],
      updateFinancials: vi.fn(),
    });
  });

  const updateFinancials = () => useStore.getState().updateFinancials as ReturnType<typeof vi.fn>;

  // The project write queue already batches the saves (750 ms) and flushes them on page hide.
  it('sends each edit to the store as it comes', () => {
    const { result } = renderHook(() => useFinancialModelingSession('proj-fin-1'));

    act(() => {
      result.current.handleUpdate({ devCost: 250 });
      result.current.handleUpdate({ discountRate: 0.08 });
      result.current.handleUpdate({ plannedCostByStage: { development: 9 }, actualCostByStage: { testing: 4 } });
    });

    expect(updateFinancials().mock.calls).toEqual([
      ['proj-fin-1', { devCost: 250 }],
      ['proj-fin-1', { discountRate: 0.08 }],
      ['proj-fin-1', { plannedCostByStage: { development: 9 }, actualCostByStage: { testing: 4 } }],
    ]);
  });

  it('edits the cash flows the project has when the edit runs, not when it was made', () => {
    const { result } = renderHook(() => useFinancialModelingSession('proj-fin-1'));
    const { handleEditCashFlows } = result.current;
    // As an Undo pressed after another edit: the handler is the old one.
    act(() => useStore.setState({ prismProjects: [{ ...BASE_PROJECT, financials: { ...ZERO_FINANCIALS, cashFlows: [{ year: 1, amount: 7 }] } }] }));
    act(() => handleEditCashFlows((current) => [...current, { year: 2, amount: 5_000 }]));

    expect(updateFinancials()).toHaveBeenCalledWith('proj-fin-1', { cashFlows: [{ year: 1, amount: 7 }, { year: 2, amount: 5_000 }] });
  });

  // Found in the manual check, 2026-12-15: the form stamped the entry, but this session dropped it.
  it('saves when the probabilities were entered along with the probability', () => {
    const { result } = renderHook(() => useFinancialModelingSession('proj-fin-1'));

    act(() => {
      result.current.handleUpdate({ probabilityCommercialSuccess: 0.72, probabilitiesSetAt: '2026-12-15T20:00:00.000Z' });
    });

    expect(updateFinancials()).toHaveBeenCalledWith('proj-fin-1', {
      probabilityCommercialSuccess: 0.72,
      probabilitiesSetAt: '2026-12-15T20:00:00.000Z',
    });
  });

  // Any key missing from the session's list is dropped without a word.
  it("puts a group estimate's record in the project with its average", async () => {
    useStore.setState({ updateFinancials: useStore.getInitialState().updateFinancials });
    const { result } = renderHook(() => useFinancialModelingSession('proj-fin-1'));
    const usedAt = '2026-12-25T20:00:00.000Z';
    const record: GroupEstimate = { id: 'g1', probability: 'pc', people: ['Ana', 'Ben'], rounds: [[0.4, 0.5]], before: 0.5, usedAt };

    await act(async () => {
      expect(await result.current.handleUpdateStored({ probabilityCommercialSuccess: 0.45, probabilitiesSetAt: usedAt, groupEstimates: [record] })).toBe(true);
    });

    expect(useStore.getState().prismProjects[0]!.financials).toMatchObject({ probabilityCommercialSuccess: 0.45, probabilitiesSetAt: usedAt, groupEstimates: [record] });
  });

  it('passes on only the fields a user edits, never the derived ones', () => {
    const { result } = renderHook(() => useFinancialModelingSession('proj-fin-1'));

    act(() => {
      result.current.handleUpdate({ ecv: 999, pv: 1 });
      result.current.handleUpdate({ resourcesRemaining: 42_000, ecv: 5 });
    });

    expect(updateFinancials().mock.calls).toEqual([['proj-fin-1', { resourcesRemaining: 42_000 }]]);
  });
});
