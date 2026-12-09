import { renderHook, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePrismScoringSession } from '../use-prism-scoring-session';
import { useStore } from '@/composition/store';
import type { PrismProject } from '@/modules/projects/model';
import type { PrismEvaluationModel } from '@/modules/projects/model';

const ZERO_FINANCIALS = {
  devCost: 0,
  commercializationCost: 0,
  validationCost: 0,
  feasibilityCost: 0,
  discountRate: 0.05,
  cashFlows: [],
  probabilityFeasibilitySuccess: 0.8,
  probabilityDevelopmentSuccess: 0.7,
  probabilityValidationSuccess: 0.8,
  probabilityCommercialSuccess: 0.6,
  resourcesRemaining: 100_000,
  resourcesRemainingUnit: 'dollars' as const,
  pv: 0,
  ecv: 0,
};

const BASE_EVALUATION: PrismEvaluationModel = {
  id: 'eval-1',
  projectId: 'proj-1',
  name: 'Initial Evaluation',
  mode: 'individual',
  raters: [{ id: 'rater-1', name: 'Primary Rater', type: 'human' }],
  raterScores: [],
  calculations: {
    mainScores: {
      PA: 0,
      MA: 0,
      LMS: 0,
      LTS: 0,
      CNL: 0,
      TF: 0,
      EF: 0,
    },
    totalScore: 0,
    ps: 0,
    psModel: 'lookup',
  },
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const BASE_PROJECT: PrismProject = {
  id: 'proj-1',
  portfolioId: 'portfolio-1',
  name: 'Batch Test Project',
  description: 'Used for PRISM scoring session batching tests',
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
  prismEvaluations: [BASE_EVALUATION],
  financials: ZERO_FINANCIALS,
  gateDecisions: [],
  tags: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('usePrismScoringSession', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useStore.setState({
      prismProjects: [BASE_PROJECT],
      portfolioSettings: {
        defaultDiscountRate: 0.05,
        npviLookbackYears: 5,
        psModel: { type: 'lookup' },
        strategicBuckets: [],
        gateTemplates: {},
      },
      createEvaluation: vi.fn(),
      updatePrismRaterScoresBatch: vi.fn(),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reflects optimistic score changes before the batched store write flushes', () => {
    const { result } = renderHook(() => usePrismScoringSession('proj-1'));

    act(() => {
      result.current.handleScoreChange('PA', 'PA1', 8);
    });

    expect(result.current.scores['PA1']).toBe(8);
    expect(result.current.calculations.totalScore).toBeGreaterThan(0);
  });

  it('flushes multiple quick edits through one batched store action', () => {
    const { result } = renderHook(() => usePrismScoringSession('proj-1'));

    act(() => {
      result.current.handleScoreChange('PA', 'PA1', 5);
      result.current.handleScoreChange('PA', 'PA1', 9);
      result.current.handleScoreChange('MA', 'MA1', 7);
    });

    const batchUpdate = useStore.getState().updatePrismRaterScoresBatch as ReturnType<typeof vi.fn>;
    expect(batchUpdate).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(250);
    });

    expect(batchUpdate).toHaveBeenCalledTimes(1);
    expect(batchUpdate).toHaveBeenCalledWith('proj-1', 'eval-1', 'rater-1', [
      { criterionId: 'PA', subFactorId: 'PA1', score: 9 },
      { criterionId: 'MA', subFactorId: 'MA1', score: 7 },
    ]);
  });
});
