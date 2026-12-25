import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { ProjectCharterCard } from '../ProjectCharterCard';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject } from '@/modules/projects/model';

const { mockFlushQueuedPrismProjectWrites, mockDownloadCharterHtml } = vi.hoisted(() => ({
  mockFlushQueuedPrismProjectWrites: vi.fn(),
  mockDownloadCharterHtml: vi.fn(),
}));

vi.mock('@/modules/projects/state/prism-project-write', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/modules/projects/state/prism-project-write')>()),
  flushQueuedPrismProjectWrites: mockFlushQueuedPrismProjectWrites,
}));

vi.mock('@/modules/projects/ui/download-charter', () => ({
  downloadCharterHtml: mockDownloadCharterHtml,
}));

function setProject(overrides: Partial<PrismProject> = {}) {
  useStore.setState({
    prismProjects: [{ ...makeProject({ gate: 3 }), id: 'p1', ...overrides }],
    updatePrismProject: vi.fn(),
  });
}

describe('ProjectCharterCard', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockFlushQueuedPrismProjectWrites.mockReset();
    mockDownloadCharterHtml.mockReset();
    setProject();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders the title and a Download HTML button', () => {
    render(<ProjectCharterCard projectId="p1" />);
    // A section title, in the one heading rhythm.
    expect(screen.getByRole('heading', { level: 2, name: 'Project Charter (PDMA Investment Case)' })).toBeInTheDocument();
    // The name is the visible text, so a voice command that reads the button finds it (WCAG 2.5.3).
    expect(screen.getByRole('button', { name: 'Download HTML' })).toBeInTheDocument();
  });

  it('starts collapsed when no charter content exists', () => {
    render(<ProjectCharterCard projectId="p1" />);
    expect(screen.queryByLabelText('Market Problem')).toBeNull();
  });

  it('starts expanded when charter has any content', () => {
    setProject({
      charter: { marketProblem: 'A real market gap.', targetSegment: '', proposedSolution: '', valueProposition: '', estimatedResources: '', pathToMarket: '', hseNotes: '' },
    });
    render(<ProjectCharterCard projectId="p1" />);
    expect(screen.getByLabelText('Market Problem')).toBeInTheDocument();
  });

  it('toggles open/closed on toggle-button click', () => {
    render(<ProjectCharterCard projectId="p1" />);
    const toggle = screen.getByRole('button', { name: /toggle project charter/i });

    fireEvent.click(toggle);
    expect(screen.getByLabelText('Market Problem')).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(screen.queryByLabelText('Market Problem')).toBeNull();
  });

  it('saves a run of edits once, as soon as typing rests', () => {
    setProject({
      charter: { marketProblem: 'Initial.', targetSegment: '', proposedSolution: '', valueProposition: '', estimatedResources: '', pathToMarket: '', hseNotes: '' },
    });
    render(<ProjectCharterCard projectId="p1" />);

    fireEvent.change(screen.getByLabelText('Market Problem'), { target: { value: 'edit 1' } });
    fireEvent.change(screen.getByLabelText('Target Segment'), { target: { value: 'edit 2' } });

    const updatePrismProject = useStore.getState().updatePrismProject as ReturnType<typeof vi.fn>;
    expect(updatePrismProject).not.toHaveBeenCalled();

    // In the browser it does not wait longer: Firefox can cut off a save made as the tab closes.
    act(() => {
      vi.advanceTimersByTime(150);
    });

    expect(updatePrismProject).toHaveBeenCalledTimes(1);
    expect(updatePrismProject).toHaveBeenCalledWith('p1', {
      charter: expect.objectContaining({
        marketProblem: 'edit 1',
        targetSegment: 'edit 2',
      }),
    });
  });

  it('flushes pending edits on unmount and forces queued persistence', () => {
    setProject({
      charter: { marketProblem: 'Initial.', targetSegment: '', proposedSolution: '', valueProposition: '', estimatedResources: '', pathToMarket: '', hseNotes: '' },
    });
    const { unmount } = render(<ProjectCharterCard projectId="p1" />);

    fireEvent.change(screen.getByLabelText('Path to Market'), { target: { value: 'Direct sales.' } });

    unmount();

    const updatePrismProject = useStore.getState().updatePrismProject as ReturnType<typeof vi.fn>;
    expect(updatePrismProject).toHaveBeenCalledTimes(1);
    expect(mockFlushQueuedPrismProjectWrites).toHaveBeenCalled();
  });

  it('Download HTML button flushes pending edits and calls download with current draft', () => {
    setProject({
      charter: { marketProblem: 'Saved version.', targetSegment: '', proposedSolution: '', valueProposition: '', estimatedResources: '', pathToMarket: '', hseNotes: '' },
    });
    render(<ProjectCharterCard projectId="p1" />);

    fireEvent.change(screen.getByLabelText('Market Problem'), { target: { value: 'Unsaved draft version.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Download HTML' }));

    expect(mockFlushQueuedPrismProjectWrites).toHaveBeenCalled();
    expect(mockDownloadCharterHtml).toHaveBeenCalledWith(
      expect.objectContaining({
        charter: expect.objectContaining({ marketProblem: 'Unsaved draft version.' }),
      }),
    );
  });

  it('shows the charter read-only to a role without edit:projects, and still downloads it', () => {
    setProject({
      charter: { marketProblem: 'A real market gap.', targetSegment: '', proposedSolution: '', valueProposition: '', estimatedResources: '', pathToMarket: '', hseNotes: '' },
    });
    useStore.setState({ viewerRole: 'viewer' });
    onTestFinished(() => useStore.setState({ viewerRole: null }));
    render(<ProjectCharterCard projectId="p1" />);
    expect(screen.getByLabelText('Market Problem')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Download HTML' })).toBeEnabled();
  });
});
