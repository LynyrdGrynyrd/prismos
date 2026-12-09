import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProductRoadmapTimeline } from '../ProductRoadmapTimeline';
import { makeProject } from '@/components/prism/__tests__/fixtures/canvas-fixtures';
import type { PrismProject, InnovationType } from '@/types/prism-project';

function withDates(
  id: string,
  innovationType: InnovationType,
  createdAt: string,
  targetLaunchDate?: string,
  actualLaunchDate?: string,
): PrismProject {
  return {
    ...makeProject({ gate: 3 }),
    id,
    name: id,
    innovationType,
    createdAt,
    targetLaunchDate,
    actualLaunchDate,
  };
}

describe('ProductRoadmapTimeline', () => {
  it('renders empty-state CTA when no projects have launch dates', () => {
    render(<ProductRoadmapTimeline projects={[withDates('a', 'incremental', '2024-01-01T00:00:00Z')]} />);
    expect(screen.getByText(/Set a Target Launch Date/i)).toBeInTheDocument();
  });

  it('renders the SVG roadmap when at least one project has a launch date', () => {
    render(
      <ProductRoadmapTimeline
        projects={[
          withDates('alpha', 'incremental', '2024-01-01T00:00:00Z', '2024-12-31'),
        ]}
      />,
    );
    expect(
      screen.getByRole('img', { name: /product roadmap timeline/i }),
    ).toBeInTheDocument();
  });

  it('groups projects by innovationType (Incremental / Adjacent / Transformational labels)', () => {
    render(
      <ProductRoadmapTimeline
        projects={[
          withDates('inc-a', 'incremental', '2024-01-01T00:00:00Z', '2024-12-31'),
          withDates('adj-a', 'adjacent', '2024-01-01T00:00:00Z', '2025-06-30'),
          withDates('trans-a', 'transformational', '2024-01-01T00:00:00Z', '2026-12-31'),
        ]}
      />,
    );
    const svg = screen.getByRole('img', { name: /product roadmap timeline/i });
    expect(within(svg).getByText('Incremental')).toBeInTheDocument();
    expect(within(svg).getByText('Adjacent')).toBeInTheDocument();
    expect(within(svg).getByText('Transformational')).toBeInTheDocument();
  });

  it('omits a group label when no projects belong to that innovation type', () => {
    render(
      <ProductRoadmapTimeline
        projects={[withDates('inc', 'incremental', '2024-01-01T00:00:00Z', '2024-12-31')]}
      />,
    );
    const svg = screen.getByRole('img', { name: /product roadmap timeline/i });
    expect(within(svg).queryByText('Adjacent')).toBeNull();
    expect(within(svg).queryByText('Transformational')).toBeNull();
  });

  it('lists only the innovation types on the roadmap in its legend', () => {
    const { container } = render(
      <ProductRoadmapTimeline
        projects={[withDates('trans', 'transformational', '2024-01-01T00:00:00Z', '2024-12-31')]}
      />,
    );
    const svg = screen.getByRole('img', { name: /product roadmap timeline/i });
    const legend = container.querySelector('svg + div');
    expect(legend).not.toBeNull();
    expect(svg).not.toContainElement(legend as HTMLElement);
    expect(within(legend as HTMLElement).getByText('Transformational')).toBeInTheDocument();
    expect(within(legend as HTMLElement).queryByText('Radical')).toBeNull();
    expect(within(legend as HTMLElement).queryByText('Incremental')).toBeNull();
  });

  it('renders project name (truncated to 22 chars + ellipsis when long)', () => {
    render(
      <ProductRoadmapTimeline
        projects={[
          withDates(
            'project-with-a-really-long-name-that-overflows',
            'incremental',
            '2024-01-01T00:00:00Z',
            '2024-12-31',
          ),
        ]}
      />,
    );
    const svg = screen.getByRole('img', { name: /product roadmap timeline/i });
    expect(within(svg).getByText(/project-with-a-really-…|…/)).toBeInTheDocument();
  });

  it('skips projects whose launch date is before createdAt (invalid range)', () => {
    render(
      <ProductRoadmapTimeline
        projects={[
          withDates('valid', 'incremental', '2024-01-01T00:00:00Z', '2024-12-31'),
          withDates('invalid', 'incremental', '2025-01-01T00:00:00Z', '2024-06-30'),
        ]}
      />,
    );
    const svg = screen.getByRole('img', { name: /product roadmap timeline/i });
    expect(within(svg).getByText('valid')).toBeInTheDocument();
    expect(within(svg).queryByText('invalid')).toBeNull();
  });

  it('prefers actualLaunchDate over targetLaunchDate when both are set (launched bar)', () => {
    render(
      <ProductRoadmapTimeline
        projects={[
          withDates('launched', 'incremental', '2024-01-01T00:00:00Z', '2024-12-31', '2024-09-15'),
        ]}
      />,
    );
    const svg = screen.getByRole('img', { name: /product roadmap timeline/i });
    // Title contains "launched" tag
    expect(svg.outerHTML).toMatch(/\(launched\)/);
  });

  it('renders quarter headers (e.g. Q1 \'24)', () => {
    render(
      <ProductRoadmapTimeline
        projects={[withDates('a', 'incremental', '2024-01-01T00:00:00Z', '2024-12-31')]}
      />,
    );
    const svg = screen.getByRole('img', { name: /product roadmap timeline/i });
    expect(within(svg).getByText("Q1 '24")).toBeInTheDocument();
  });
});
