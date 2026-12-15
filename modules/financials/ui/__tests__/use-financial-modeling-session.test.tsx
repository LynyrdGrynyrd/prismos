import { renderHook, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import type { PrismProject } from '@/modules/projects/model';

const { mockFlushQueuedPrismProjectWrites } = vi.hoisted(() => ({
  mockFlushQueuedPrismProjectWrites: vi.fn(),
}));

vi.mock('@/modules/projects/state/prism-project-write', () => ({
  flushQueuedPrismProjectWrites: mockFlushQueuedPrismProjectWrites,
}));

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
    vi.useFakeTimers();
    mockFlushQueuedPrismProjectWrites.mockReset();
    useStore.setState({
      prismProjects: [BASE_PROJECT],
      updateFinancials: vi.fn(),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // B-02: removing by year took out every row of that year.
  it('removes only the cash flow at the given index', () => {
    const cashFlows = [
      { year: 3, amount: 3_900_000 },
      { year: 3, amount: 100_000 },
      { year: 4, amount: 400 },
    ];
    useStore.setState({ prismProjects: [{ ...BASE_PROJECT, financials: { ...ZERO_FINANCIALS, cashFlows } }] });
    const { result } = renderHook(() => useFinancialModelingSession('proj-fin-1'));

    act(() => {
      result.current.handleRemoveCashFlow(1);
    });

    expect(result.current.financials?.cashFlows).toEqual([
      { year: 3, amount: 3_900_000 },
      { year: 4, amount: 400 },
    ]);
  });

  it('reflects optimistic financial edits before the store flush runs', () => {
    const { result } = renderHook(() => useFinancialModelingSession('proj-fin-1'));

    act(() => {
      result.current.handleUpdate({ devCost: 250 });
    });

    expect(result.current.financials?.devCost).toBe(250);

    const updateFinancials = useStore.getState().updateFinancials as ReturnType<typeof vi.fn>;
    expect(updateFinancials).not.toHaveBeenCalled();
  });

  it('flushes multiple financial edits through one store update', () => {
    const { result } = renderHook(() => useFinancialModelingSession('proj-fin-1'));

    act(() => {
      result.current.handleUpdate({ devCost: 250 });
      result.current.handleUpdate({ discountRate: 0.08 });
      result.current.handleAddCashFlow({ year: 2, amount: 5_000 });
    });

    const updateFinancials = useStore.getState().updateFinancials as ReturnType<typeof vi.fn>;
    expect(updateFinancials).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(400);
    });

    expect(updateFinancials).toHaveBeenCalledTimes(1);
    expect(updateFinancials).toHaveBeenCalledWith('proj-fin-1', {
      devCost: 250,
      discountRate: 0.08,
      cashFlows: [
        { year: 1, amount: 1_000 },
        { year: 2, amount: 5_000 },
      ],
    });
  });

  // Found in the manual check, 2026-12-15: the form stamped the entry, but this session dropped it.
  it('saves when the probabilities were entered along with the probability', () => {
    const { result } = renderHook(() => useFinancialModelingSession('proj-fin-1'));

    act(() => {
      result.current.handleUpdate({ probabilityCommercialSuccess: 0.72, probabilitiesSetAt: '2026-12-15T20:00:00.000Z' });
    });
    act(() => {
      vi.advanceTimersByTime(400);
    });

    const updateFinancials = useStore.getState().updateFinancials as ReturnType<typeof vi.fn>;
    expect(updateFinancials).toHaveBeenCalledWith('proj-fin-1', {
      probabilityCommercialSuccess: 0.72,
      probabilitiesSetAt: '2026-12-15T20:00:00.000Z',
    });
  });

  it('flushes pending edits on unmount and forces queued persistence out', () => {
    const { result, unmount } = renderHook(() => useFinancialModelingSession('proj-fin-1'));

    act(() => {
      result.current.handleUpdate({ resourcesRemaining: 42_000 });
    });

    const updateFinancials = useStore.getState().updateFinancials as ReturnType<typeof vi.fn>;

    unmount();

    expect(updateFinancials).toHaveBeenCalledTimes(1);
    expect(updateFinancials).toHaveBeenCalledWith('proj-fin-1', {
      resourcesRemaining: 42_000,
    });
    expect(mockFlushQueuedPrismProjectWrites).toHaveBeenCalledTimes(1);
  });
});
