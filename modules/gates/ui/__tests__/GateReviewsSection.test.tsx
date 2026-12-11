import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { makeProject as makeCanvasProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject } from '@/modules/projects/model';
import { GateReviewsSection } from '../GateReviewsSection';

function show(project: PrismProject, disabled = false) {
  useStore.setState({ prismProjects: [project], gateReviews: [], isGateReviewsHydrated: true, loadGateReviews: vi.fn() });
  return render(<GateReviewsSection projectId={project.id} gateNumber={project.gateNumber} disabled={disabled} />);
}

const newReview = () => screen.queryByRole('button', { name: 'New Review' });

describe('GateReviewsSection', () => {
  beforeEach(() => useStore.setState({ prismProjects: [], gateReviews: [] }));

  it('offers a review of the gate that closes the stage', () => {
    show(makeProject({ stage: 'testing', gateNumber: 4 }));
    expect(newReview()).toBeEnabled();
  });

  it('disables New Review while the project form is in edit mode', async () => {
    const { container } = show(makeProject(), true);
    expect(newReview()).toBeDisabled();
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(['killed', 'completed'] as const)('hides New Review on a %s project', (status) => {
    show(makeProject({ status }));
    expect(newReview()).toBeNull();
  });

  it('checks the brief against the gate under review, not the one already passed', () => {
    // In business-case after Gate 2, with the brief filled only as far as Gate 2 asks.
    show(makeCanvasProject({ gate: 2, canvasCompleteness: 'partial' }));
    expect(screen.getByRole('status')).toHaveTextContent(/Brief incomplete/);
  });

  it('shows the brief badge on a lite project too (U-36)', () => {
    // Lite, in its first stage after Gate 1: the gate under review is Gate 3.
    show(makeCanvasProject({ gate: 1, canvasCompleteness: 'empty', processVariant: 'lite' }));
    expect(screen.getByRole('status')).toHaveTextContent('Brief incomplete (2/5)');
  });

  it('shows a requested gate review with its date (G-11)', async () => {
    const { container } = show(makeProject({ gateReviewRequestedAt: '2026-12-08' }));
    expect(screen.getByText('Review requested Dec 8, 2026')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('waits for the gate reviews before offering New Review, so the form sees open conditions', () => {
    useStore.setState({
      prismProjects: [makeProject()],
      gateReviews: [],
      isGateReviewsHydrated: false,
      loadGateReviews: vi.fn(() => new Promise<void>(() => undefined)),
    });
    render(<GateReviewsSection projectId="proj-1" gateNumber={3} />);
    expect(newReview()).toBeDisabled();
  });

  it('hides New Review where no gate closes the stage', () => {
    show(makeProject({ stage: 'launch', gateNumber: 5 }));
    expect(newReview()).toBeNull();
  });
});
