import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectCanvas } from '../ProjectCanvas';
import { useStore } from '@/store';
import type { PrismProject } from '@/types/prism-project';

const { mockFlushQueuedPrismProjectWrites } = vi.hoisted(() => ({
  mockFlushQueuedPrismProjectWrites: vi.fn(),
}));

vi.mock('@/store/prism-project-write', () => ({
  flushQueuedPrismProjectWrites: mockFlushQueuedPrismProjectWrites,
}));

const BASE_PROJECT: PrismProject = {
  id: 'proj-canvas-1',
  portfolioId: 'portfolio-1',
  name: 'Canvas Buffer Test Project',
  description: 'Used for ProjectCanvas buffering tests',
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
  financials: {
    devCost: 0,
    commercializationCost: 0,
    validationCost: 0,
    feasibilityCost: 0,
    discountRate: 0.05,
    cashFlows: [],
    probabilityFeasibilitySuccess: 0.8,
    probabilityDevelopmentSuccess: 0.7,
    probabilityValidationSuccess: 0.6,
    probabilityCommercialSuccess: 0.5,
    resourcesRemaining: 100_000,
    resourcesRemainingUnit: 'dollars',
    pv: 0,
    ecv: 0,
  },
  gateDecisions: [],
  tags: [],
  canvas: {
    productDescription: 'Current product description',
    technicalApproach: 'Existing technical approach',
  },
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('ProjectCanvas', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockFlushQueuedPrismProjectWrites.mockReset();
    useStore.setState({
      prismProjects: [BASE_PROJECT],
      updatePrismProject: vi.fn(),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps textarea edits local before the debounced flush runs', () => {
    render(<ProjectCanvas projectId="proj-canvas-1" />);

    const productDescription = screen.getByLabelText('Product Description');
    fireEvent.change(productDescription, { target: { value: 'Locally edited description' } });

    expect(productDescription).toHaveValue('Locally edited description');

    const updatePrismProject = useStore.getState().updatePrismProject as ReturnType<typeof vi.fn>;
    expect(updatePrismProject).not.toHaveBeenCalled();
  });

  it('flushes multiple quick canvas edits through one store update', () => {
    render(<ProjectCanvas projectId="proj-canvas-1" />);

    fireEvent.change(screen.getByLabelText('Product Description'), {
      target: { value: 'Updated product description' },
    });
    fireEvent.change(screen.getByLabelText('Target Market'), {
      target: { value: 'First market draft' },
    });
    fireEvent.change(screen.getByLabelText('Target Market'), {
      target: { value: 'Final target market' },
    });

    const updatePrismProject = useStore.getState().updatePrismProject as ReturnType<typeof vi.fn>;
    expect(updatePrismProject).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(600);
    });

    expect(updatePrismProject).toHaveBeenCalledTimes(1);
    expect(updatePrismProject).toHaveBeenCalledWith('proj-canvas-1', {
      canvas: {
        productDescription: 'Updated product description',
        targetMarket: 'Final target market',
        valueProposition: '',
        technicalApproach: 'Existing technical approach',
        competitiveLandscape: '',
      },
    });
  });

  it('flushes pending edits on unmount and forces queued persistence out', () => {
    const { unmount } = render(<ProjectCanvas projectId="proj-canvas-1" />);

    fireEvent.change(screen.getByLabelText('Value Proposition'), {
      target: { value: 'Compelling differentiated value' },
    });

    const updatePrismProject = useStore.getState().updatePrismProject as ReturnType<typeof vi.fn>;

    unmount();

    expect(updatePrismProject).toHaveBeenCalledTimes(1);
    expect(updatePrismProject).toHaveBeenCalledWith('proj-canvas-1', {
      canvas: {
        productDescription: 'Current product description',
        targetMarket: '',
        valueProposition: 'Compelling differentiated value',
        technicalApproach: 'Existing technical approach',
        competitiveLandscape: '',
      },
    });
    expect(mockFlushQueuedPrismProjectWrites).toHaveBeenCalledTimes(1);
  });
});
