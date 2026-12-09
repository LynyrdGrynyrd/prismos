import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { TtmTimelineBar } from '../TtmTimelineBar';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject } from '@/modules/projects/model/prism-project';

function setProject(overrides: Partial<PrismProject>) {
  useStore.setState({
    prismProjects: [{ ...makeProject({ gate: 3 }), id: 'p1', ...overrides }],
  });
}

describe('TtmTimelineBar', () => {
  beforeEach(() => {
    useStore.setState({ prismProjects: [] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders "No project data" when project not found', () => {
    render(<TtmTimelineBar projectId="missing" />);
    expect(screen.getByText(/No project data/i)).toBeInTheDocument();
  });

  it('renders launched-state with actual days when actualLaunchDate is set', () => {
    setProject({
      createdAt: '2024-01-01T00:00:00.000Z',
      actualLaunchDate: '2024-12-31',
    });
    render(<TtmTimelineBar projectId="p1" />);
    expect(screen.getByText(/Launched in/)).toBeInTheDocument();
    expect(screen.getByText(/365 days/)).toBeInTheDocument();
  });

  it('shows slippage callout (positive = late, red) when actual exceeds projected', () => {
    setProject({
      createdAt: '2024-01-01T00:00:00.000Z',
      targetLaunchDate: '2024-06-30',
      actualLaunchDate: '2024-12-31',
    });
    render(<TtmTimelineBar projectId="p1" />);
    expect(screen.getByText(/vs target/)).toBeInTheDocument();
    expect(screen.getByText(/\+\d+d/)).toBeInTheDocument();
  });

  it('shows slippage callout (negative = early, blue) when actual beats projected', () => {
    setProject({
      createdAt: '2024-01-01T00:00:00.000Z',
      targetLaunchDate: '2024-12-31',
      actualLaunchDate: '2024-06-30',
    });
    render(<TtmTimelineBar projectId="p1" />);
    expect(screen.getByText(/vs target/)).toBeInTheDocument();
  });

  it('renders "No launch date set" when neither targetLaunchDate nor actualLaunchDate present', () => {
    setProject({});
    render(<TtmTimelineBar projectId="p1" />);
    expect(screen.getByText(/No launch date set/i)).toBeInTheDocument();
  });

  it('renders progressbar (in-progress on track) when targetLaunchDate set but no actual', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2024-03-01T00:00:00.000Z'));
    setProject({
      createdAt: '2024-01-01T00:00:00.000Z',
      targetLaunchDate: '2024-12-31',
    });
    render(<TtmTimelineBar projectId="p1" />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.getByText(/elapsed/)).toBeInTheDocument();
    expect(screen.getByText(/365d target/)).toBeInTheDocument();
    expect(screen.queryByText(/Behind schedule/)).toBeNull();
  });

  it('renders "Behind schedule" callout when elapsed exceeds projected', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2025-06-01T00:00:00.000Z'));
    setProject({
      createdAt: '2024-01-01T00:00:00.000Z',
      targetLaunchDate: '2024-06-01',
    });
    render(<TtmTimelineBar projectId="p1" />);
    expect(screen.getByText(/Behind schedule/)).toBeInTheDocument();
  });
});
