import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { ProjectCanvas } from '../ProjectCanvas';
import { useStore } from '@/composition/store';
import type { PrismProject } from '@/modules/projects/model';

const { mockFlushQueuedPrismProjectWrites } = vi.hoisted(() => ({
  mockFlushQueuedPrismProjectWrites: vi.fn(),
}));

vi.mock('@/modules/projects/state/prism-project-write', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/modules/projects/state/prism-project-write')>()),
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

  it('titles the brief as a section, in the one heading rhythm (B-19)', () => {
    render(<ProjectCanvas projectId="proj-canvas-1" />);
    expect(screen.getByRole('heading', { level: 2, name: 'Innovation Project Brief' })).toBeInTheDocument();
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

  describe('when the stored brief changes under the card', () => {
    /** The store after another tab's save. */
    const store = (canvas: PrismProject['canvas']) =>
      act(() => useStore.setState({ prismProjects: [{ ...BASE_PROJECT, canvas: { ...BASE_PROJECT.canvas, ...canvas } }] }));
    const saves = () => (useStore.getState().updatePrismProject as ReturnType<typeof vi.fn>).mock.calls.map(([, patch]) => patch.canvas);
    const field = (name: string) => screen.getByLabelText<HTMLTextAreaElement>(name);

    it('shows the new text and does not save the old one over it', () => {
      render(<ProjectCanvas projectId="proj-canvas-1" />);

      store({ productDescription: 'Written in another tab' });
      act(() => vi.advanceTimersByTime(5_000));

      expect(field('Product Description').value).toBe('Written in another tab');
      expect(saves()).toEqual([]);
    });

    it('follows it after a save of its own too', () => {
      render(<ProjectCanvas projectId="proj-canvas-1" />);
      fireEvent.change(field('Product Description'), { target: { value: 'Mine' } });
      act(() => vi.advanceTimersByTime(600));
      expect(saves()).toHaveLength(1);
      store({ productDescription: 'Mine' });

      store({ productDescription: 'Theirs' });
      act(() => vi.advanceTimersByTime(5_000));

      expect(field('Product Description').value).toBe('Theirs');
      expect(saves()).toHaveLength(1);
    });

    it('keeps what is being typed in another field, and saves it with the new text', () => {
      render(<ProjectCanvas projectId="proj-canvas-1" />);
      fireEvent.change(field('Target Market'), { target: { value: 'Converters' } });

      store({ productDescription: 'Written in another tab' });
      act(() => vi.advanceTimersByTime(600));

      expect(saves()).toEqual([expect.objectContaining({ productDescription: 'Written in another tab', targetMarket: 'Converters' })]);
    });

    it('shows both texts when both changed one field, and saves neither until one is chosen', () => {
      render(<ProjectCanvas projectId="proj-canvas-1" />);
      fireEvent.change(field('Product Description'), { target: { value: 'Mine, half typed' } });

      store({ productDescription: 'Theirs' });
      act(() => vi.advanceTimersByTime(5_000));

      expect(field('Product Description').value).toBe('Mine, half typed');
      expect(screen.getByRole('group', { name: 'Their version: Product Description' })).toHaveTextContent('Theirs');
      expect(saves()).toEqual([]);

      fireEvent.click(screen.getByRole('button', { name: 'Use theirs: Product Description' }));
      expect(field('Product Description').value).toBe('Theirs');
      expect(screen.queryByRole('alert')).toBeNull();
    });
  });

  it('shows the brief read-only to a role without edit:projects (D-02)', () => {
    useStore.setState({ viewerRole: 'viewer' });
    onTestFinished(() => useStore.setState({ viewerRole: null }));
    render(<ProjectCanvas projectId="proj-canvas-1" />);
    const fields = screen.getAllByRole('textbox');
    expect(fields.length).toBeGreaterThan(0);
    for (const field of fields) expect(field).toBeDisabled();
  });
});

// ---------------------------------------------------------------------------
// B-1: Stage-gated warnings + gate-specific CTA
// ---------------------------------------------------------------------------

describe('ProjectCanvas — stage-gated warnings (B-1)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockFlushQueuedPrismProjectWrites.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // The brief answers the gate under review, the one that closes the stage.
  const AT_GATE_2 = { stage: 'scoping', gateNumber: 1 } as const;
  const AT_GATE_3 = { stage: 'business-case', gateNumber: 2 } as const;

  function setProject(overrides: Partial<PrismProject> = {}) {
    useStore.setState({
      prismProjects: [{ ...BASE_PROJECT, ...overrides }],
      updatePrismProject: vi.fn(),
    });
  }

  it('renders amber "Required for Gate N" warning for missing canvas fields at current gate', () => {
    setProject({ ...AT_GATE_3 });
    render(<ProjectCanvas projectId="proj-canvas-1" />);

    // Gate 3 needs targetMarket + valueProposition + technicalApproach + competitiveLandscape.
    // Existing canvas fills productDescription + technicalApproach. So missing: targetMarket,
    // valueProposition, competitiveLandscape.
    const warnings = screen.getAllByText(/Required for Gate 3/);
    expect(warnings.length).toBeGreaterThanOrEqual(3);
  });

  it('renders emerald "Complete" indicator for filled fields at current gate', () => {
    setProject({
      ...AT_GATE_3,
      canvas: {
        productDescription: 'P',
        targetMarket: 'T',
        valueProposition: 'V',
        technicalApproach: 'TA',
        competitiveLandscape: 'C',
      },
    });
    render(<ProjectCanvas projectId="proj-canvas-1" />);

    const completeIndicators = screen.getAllByText('Complete');
    expect(completeIndicators.length).toBeGreaterThanOrEqual(4);
  });

  it('draws the brief status labels at a size and shade that pass AA on the card (B-07, D-21)', () => {
    setProject({ ...AT_GATE_3 });
    render(<ProjectCanvas projectId="proj-canvas-1" />);

    // emerald-600 / amber-600 at 10px measured 3.49:1 on the light card.
    const labels = [screen.getAllByText('Complete')[0]!, screen.getAllByText(/Required for Gate 3/)[0]!];
    for (const label of labels) {
      expect(label).toHaveClass('text-xs');
      expect(label.className).not.toMatch(/text-\[10px\]|text-(emerald|amber)-600/);
    }
    expect(labels[0]).toHaveClass('text-success');
    expect(labels[1]).toHaveClass('text-warning');
  });

  it('shows no line of helper text on a collapsed brief no gate asks for (B-28)', () => {
    setProject({ ...AT_GATE_3, trackType: 'technology-development', canvas: {} });
    render(<ProjectCanvas projectId="proj-canvas-1" />);

    expect(screen.getByRole('button', { name: 'Toggle project brief' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(/AI-PRISM|improve .* accuracy/)).toBeNull();
  });

  it('does NOT render warnings for unsupported track (technology-development)', () => {
    setProject({ ...AT_GATE_3, trackType: 'technology-development' });
    render(<ProjectCanvas projectId="proj-canvas-1" />);

    expect(screen.queryByText(/Required for Gate/)).toBeNull();
  });

  it('does NOT render warnings for invalid (track, variant) combo (commercial+td)', () => {
    setProject({ ...AT_GATE_3, trackType: 'commercial', processVariant: 'td' });
    render(<ProjectCanvas projectId="proj-canvas-1" />);

    expect(screen.queryByText(/Required for Gate/)).toBeNull();
  });

  it('uses gate-specific CTA copy when collapsed and incomplete', () => {
    setProject({
      ...AT_GATE_2,
      canvas: {
        productDescription: '',
        targetMarket: '',
        valueProposition: '',
        technicalApproach: '',
        competitiveLandscape: '',
      },
    });
    render(<ProjectCanvas projectId="proj-canvas-1" />);

    // Empty canvas → form starts collapsed → CTA visible at top of card
    expect(screen.getByText(/Gate 2 needs:/)).toBeInTheDocument();
    expect(screen.getByText(/Target market/)).toBeInTheDocument();
    expect(screen.getByText(/Value proposition/)).toBeInTheDocument();
  });

  it('hides CTA "Gate N needs" when all required fields filled', () => {
    setProject({
      ...AT_GATE_2,
      canvas: {
        productDescription: '',
        targetMarket: 'Set',
        valueProposition: 'Set',
        technicalApproach: '',
        competitiveLandscape: '',
      },
    });
    render(<ProjectCanvas projectId="proj-canvas-1" />);

    // Required fields filled → no missing-fields CTA
    expect(screen.queryByText(/Gate 2 needs:/)).toBeNull();
  });

  const FULL_BRIEF = {
    productDescription: 'P',
    targetMarket: 'T',
    valueProposition: 'V',
    technicalApproach: 'TA',
    competitiveLandscape: 'C',
  };
  const closeBrief = () => fireEvent.click(screen.getByRole('button', { name: 'Toggle project brief' }));

  it('says a complete brief is complete once it is closed (U-36)', async () => {
    vi.useRealTimers();
    setProject({ ...AT_GATE_3, canvas: FULL_BRIEF });
    const { container } = render(<ProjectCanvas projectId="proj-canvas-1" />);
    closeBrief();

    expect(screen.getByText('Brief complete for Gate 3')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('says no complete at Gate 1, which asks for no section, nor for the gate already passed', () => {
    const oneSection = { productDescription: 'P', targetMarket: '', valueProposition: '', technicalApproach: '', competitiveLandscape: '' };
    setProject({ stage: 'discovery', gateNumber: 1, canvas: oneSection });
    const { unmount } = render(<ProjectCanvas projectId="proj-canvas-1" />);
    closeBrief();
    expect(screen.queryByText(/complete/i)).toBeNull();
    unmount();

    // Past Gate 1, on the way to Gate 2.
    setProject({ ...AT_GATE_2, canvas: oneSection });
    render(<ProjectCanvas projectId="proj-canvas-1" />);
    closeBrief();
    expect(screen.queryByText(/complete/i)).toBeNull();
    expect(screen.getByText('Gate 2 needs: Target market, Value proposition.')).toBeInTheDocument();
  });

  it("names a lite project's missing fields at Gate 5 once the brief is closed (U-36)", () => {
    setProject({ processVariant: 'lite', stage: 'launch', gateNumber: 5, canvas: { ...FULL_BRIEF, competitiveLandscape: '' } });
    render(<ProjectCanvas projectId="proj-canvas-1" />);
    closeBrief();

    expect(screen.getByText('Gate 5 needs: Competitive landscape.')).toBeInTheDocument();
  });

  it('marks filled fields Complete on a technology-development project too (U-36)', () => {
    setProject({ trackType: 'technology-development', processVariant: 'td', stage: 'development', gateNumber: 2, canvas: { technicalApproach: 'TA', targetMarket: 'T' } });
    render(<ProjectCanvas projectId="proj-canvas-1" />);

    expect(screen.getAllByText('Complete')).toHaveLength(2);
  });

  it('warning surface tracks gate advancement (Gate 2 → 3 — form open)', () => {
    // Pre-fill productDescription so the form auto-opens (hasCanvasContent === true)
    setProject({
      ...AT_GATE_2,
      canvas: { productDescription: 'X', targetMarket: '', valueProposition: '', technicalApproach: '', competitiveLandscape: '' },
    });
    const { rerender } = render(<ProjectCanvas projectId="proj-canvas-1" />);

    // Gate 2 — targetMarket + valueProposition required
    expect(screen.getAllByText(/Required for Gate 2/).length).toBe(2);

    // Advance to Gate 3 — technicalApproach + competitiveLandscape also required now
    setProject({
      ...AT_GATE_3,
      canvas: { productDescription: 'X', targetMarket: '', valueProposition: '', technicalApproach: '', competitiveLandscape: '' },
    });
    rerender(<ProjectCanvas projectId="proj-canvas-1" />);
    expect(screen.getAllByText(/Required for Gate 3/).length).toBe(4);
  });
});
