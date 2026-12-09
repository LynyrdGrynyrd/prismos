import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { GateReviewForm } from '../GateReviewForm';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

describe('GateReviewForm — canvas warning surface (B-1)', () => {
  beforeEach(() => {
    useStore.setState({
      addGateReview: vi.fn(),
    });
  });

  function setProject(opts: Parameters<typeof makeProject>[0]) {
    useStore.setState({
      prismProjects: [{ ...makeProject(opts), id: 'p1' }],
    });
  }

  it('renders amber "Project brief incomplete" warning when canvas missing required fields', () => {
    setProject({ gate: 3, canvasCompleteness: 'partial' });
    render(<GateReviewForm projectId="p1" gateNumber={3} />);

    expect(screen.getByText(/Project brief incomplete for Gate 3/)).toBeInTheDocument();
    // Two of three Gate-3-only canvas fields missing in PARTIAL fixture
    expect(screen.getByText(/Technical approach/)).toBeInTheDocument();
    expect(screen.getByText(/Competitive landscape/)).toBeInTheDocument();
  });

  it('does NOT render warning when canvas is complete at the current gate', () => {
    setProject({ gate: 3, canvasCompleteness: 'complete' });
    render(<GateReviewForm projectId="p1" gateNumber={3} />);

    expect(screen.queryByText(/Project brief incomplete/)).toBeNull();
  });

  it('does NOT render warning for unsupported track (technology-development)', () => {
    setProject({ gate: 3, canvasCompleteness: 'empty', trackType: 'technology-development' });
    render(<GateReviewForm projectId="p1" gateNumber={3} />);

    expect(screen.queryByText(/Project brief incomplete/)).toBeNull();
  });

  it('does NOT render warning for unsupported variant (xpress)', () => {
    setProject({ gate: 3, canvasCompleteness: 'empty', processVariant: 'xpress' });
    render(<GateReviewForm projectId="p1" gateNumber={3} />);

    expect(screen.queryByText(/Project brief incomplete/)).toBeNull();
  });

  it('does NOT render warning when project.canvas is undefined (legacy data)', () => {
    setProject({ gate: 3, canvasCompleteness: 'undefined' });
    render(<GateReviewForm projectId="p1" gateNumber={3} />);

    expect(screen.queryByText(/Project brief incomplete/)).toBeNull();
  });

  it('warning includes color+icon (AlertTriangle) per CLAUDE.md a11y rule', () => {
    setProject({ gate: 3, canvasCompleteness: 'partial' });
    render(<GateReviewForm projectId="p1" gateNumber={3} />);

    const warning = screen.getByRole('status');
    // Lucide icons render as inline SVG inside the warning
    expect(warning.querySelector('svg')).not.toBeNull();
    expect(warning.textContent).toMatch(/Project brief incomplete/);
  });
});

describe('GateReviewForm decision', () => {
  it('announces the decision the reviewer picks', async () => {
    useStore.setState({ addGateReview: vi.fn(), prismProjects: [{ ...makeProject({ gate: 3 }), id: 'p1' }] });
    render(<GateReviewForm projectId="p1" gateNumber={3} />);

    expect(screen.getByText('Selected: go')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Kill' }));

    expect(screen.getByRole('radio', { name: 'Kill' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('Selected: kill')).toBeInTheDocument();
  });
});
