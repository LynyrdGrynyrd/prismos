import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '@/store';
import { NewnessRiskMatrix } from '../NewnessRiskMatrix';
import { makeProject } from '@/components/prism/__tests__/fixtures/canvas-fixtures';
import type { PrismProject, TechnologyNewness, MarketNewness } from '@/types/prism-project';

function withNewness(
  id: string,
  technologyNewness: TechnologyNewness | undefined,
  marketNewness: MarketNewness | undefined,
): PrismProject {
  return {
    ...makeProject({ gate: 3 }),
    id,
    name: id,
    technologyNewness,
    marketNewness,
  };
}

describe('NewnessRiskMatrix', () => {
  beforeEach(() => {
    useStore.setState({ prismProjects: [] });
  });

  it('renders empty-state CTA when fewer than 2 classified projects', () => {
    render(<NewnessRiskMatrix projects={[]} />);
    expect(screen.getByText(/Set Technology Newness and Market Newness/i)).toBeInTheDocument();
    expect(screen.queryByText('Bubble size: resources remaining')).not.toBeInTheDocument();
  });

  it('still renders empty state with 1 classified project (needs ≥2)', () => {
    render(
      <NewnessRiskMatrix
        projects={[withNewness('only-one', 'new', 'new')]}
      />,
    );
    expect(screen.getByText(/Set Technology Newness and Market Newness/i)).toBeInTheDocument();
  });

  it('renders the 3x3 matrix SVG when ≥2 projects are classified', () => {
    render(
      <NewnessRiskMatrix
        projects={[
          withNewness('low-risk', 'base', 'base'),
          withNewness('high-risk', 'new', 'new'),
        ]}
      />,
    );
    expect(
      screen.getByRole('img', { name: /newness risk matrix.*3x3 grid/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('Bubble size: resources remaining')).toBeInTheDocument();
  });

  it('shows risk-distribution legend with all 4 zones', () => {
    render(
      <NewnessRiskMatrix
        projects={[
          withNewness('a', 'base', 'base'),
          withNewness('b', 'new', 'new'),
          withNewness('c', 'familiar', 'familiar'),
        ]}
      />,
    );
    expect(screen.getByText(/Low Risk:/)).toBeInTheDocument();
    expect(screen.getByText(/Medium Risk:/)).toBeInTheDocument();
    expect(screen.getByText(/^High Risk:/)).toBeInTheDocument();
    expect(screen.getByText(/^Very High Risk:/)).toBeInTheDocument();
  });

  it('shows Unclassified count in legend when some projects have missing newness fields', () => {
    render(
      <NewnessRiskMatrix
        projects={[
          withNewness('classified-1', 'base', 'base'),
          withNewness('classified-2', 'new', 'new'),
          withNewness('partial', 'new', undefined),
        ]}
      />,
    );
    expect(screen.getByText(/Unclassified: 1/)).toBeInTheDocument();
  });

  it('counts low-risk zone correctly in distribution', () => {
    render(
      <NewnessRiskMatrix
        projects={[
          withNewness('lr-1', 'base', 'base'),
          withNewness('lr-2', 'base', 'familiar'),
          withNewness('hr', 'new', 'new'),
        ]}
      />,
    );
    expect(screen.getByText(/Low Risk: 2/)).toBeInTheDocument();
    expect(screen.getByText(/Very High Risk: 1/)).toBeInTheDocument();
  });

  it('falls back to store projects when no projects prop supplied', () => {
    useStore.setState({
      prismProjects: [
        withNewness('s-1', 'base', 'base'),
        withNewness('s-2', 'new', 'new'),
      ],
    });
    render(<NewnessRiskMatrix />);
    expect(
      screen.getByRole('img', { name: /newness risk matrix/i }),
    ).toBeInTheDocument();
  });

  it('leaves killed and completed projects off the matrix', () => {
    render(
      <NewnessRiskMatrix
        projects={[
          withNewness('live-a', 'base', 'base'),
          withNewness('live-b', 'new', 'new'),
          { ...withNewness('killed', 'new', 'familiar'), status: 'killed' },
          { ...withNewness('done', 'familiar', 'new'), status: 'completed' },
        ]}
      />,
    );
    expect(screen.getByRole('img', { name: /^live-a:/ })).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /^killed:/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /^done:/ })).not.toBeInTheDocument();
  });

  it('sizes bubble area, not radius, by resources remaining', () => {
    const sized = (id: string, resourcesRemaining: number): PrismProject => {
      const project = withNewness(id, 'base', 'new');
      return { ...project, financials: { ...project.financials, resourcesRemaining } };
    };
    render(<NewnessRiskMatrix projects={[sized('big', 400_000), sized('quarter', 100_000)]} />);

    const radius = (name: RegExp) => Number(screen.getByRole('img', { name }).getAttribute('r'));
    // A quarter of the resources is a quarter of the area: half the radius.
    expect(radius(/^quarter:/) / radius(/^big:/)).toBeCloseTo(0.5, 2);
  });
});
