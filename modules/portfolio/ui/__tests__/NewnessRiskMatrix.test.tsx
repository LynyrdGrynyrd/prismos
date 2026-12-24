import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { NewnessRiskMatrix } from '../NewnessRiskMatrix';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject, TechnologyNewness, MarketNewness } from '@/modules/projects/model';
import { applyPatch } from '@/shared/lib/patch';

function withNewness(
  id: string,
  technologyNewness: TechnologyNewness | undefined,
  marketNewness: MarketNewness | undefined,
): PrismProject {
  return applyPatch({ ...makeProject({ gate: 3 }), id, name: id }, { technologyNewness, marketNewness });
}

describe('NewnessRiskMatrix', () => {
  it('with nothing to map, keeps its frame and says so in the title, with no instructions (A-28)', () => {
    render(<NewnessRiskMatrix projects={[]} />);
    expect(screen.getByRole('figure', { name: 'No Project Has Both Newness Ratings' })).toBeInTheDocument();
    expect(screen.queryByText(/Set Technology Newness and Market Newness/i)).toBeNull();
    expect(screen.queryByText('Bubble area: resources remaining')).not.toBeInTheDocument();
  });

  it('still maps nothing with 1 classified project (needs ≥2), and says so', () => {
    render(
      <NewnessRiskMatrix
        projects={[withNewness('only-one', 'new', 'new'), withNewness('unrated', undefined, undefined)]}
      />,
    );
    expect(screen.getByRole('figure', { name: 'Only 1 Project Has Both Newness Ratings' })).toHaveTextContent(
      '1 active project without both newness ratings is not plotted.',
    );
  });

  // A-10: context bubbles at 85% fill measured 2.6:1 against the card; marks need 3:1.
  it('draws its project bubbles at full strength', () => {
    const { container } = render(<NewnessRiskMatrix projects={[withNewness('a', 'base', 'base'), withNewness('b', 'new', 'new')]} />);
    expect(container.querySelectorAll('circle[fill-opacity]')).toHaveLength(0);
  });

  it('names its SVG with the chart title (A-27)', () => {
    render(<NewnessRiskMatrix projects={[withNewness('a', 'base', 'base'), withNewness('b', 'new', 'new')]} />);
    expect(screen.getByRole('img', { name: '1 of 2 Projects Sits in a High-Risk Zone' }).tagName).toBe('svg');
  });

  it('fits all three market columns on a phone (A-27)', () => {
    const wide = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 375 });
    try {
      render(<NewnessRiskMatrix projects={[withNewness('a', 'base', 'base'), withNewness('b', 'new', 'new')]} />);
      const svg = screen.getByRole('img', { name: '1 of 2 Projects Sits in a High-Risk Zone' });
      // A 375px screen leaves the card 311px: the rotated title and its gap take 24.
      expect(Number(svg.getAttribute('width')) + 24).toBeLessThanOrEqual(311);
      const newColumn = within(svg).getByText('New', { selector: 'text[text-anchor="middle"]' });
      expect(Number(newColumn.getAttribute('x'))).toBeLessThan(Number(svg.getAttribute('width')));
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: wide });
    }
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
    expect(screen.getByRole('img', { name: '1 of 2 Projects Sits in a High-Risk Zone' })).toBeInTheDocument();
    expect(screen.getByText('Bubble area: resources remaining')).toBeInTheDocument();
  });

  it('titles the matrix with the projects in high-risk zones', () => {
    const { unmount } = render(
      <NewnessRiskMatrix
        projects={[
          withNewness('a', 'base', 'base'),
          withNewness('b', 'new', 'new'),
          withNewness('c', 'familiar', 'familiar'),
        ]}
      />,
    );
    expect(screen.getByRole('heading', { name: '1 of 3 Projects Sits in a High-Risk Zone' })).toBeInTheDocument();
    unmount();

    render(
      <NewnessRiskMatrix
        projects={[
          withNewness('a', 'base', 'base'),
          withNewness('b', 'new', 'new'),
          withNewness('c', 'familiar', 'new'),
        ]}
      />,
    );
    expect(screen.getByRole('heading', { name: '2 of 3 Projects Sit in High-Risk Zones' })).toBeInTheDocument();
  });

  it('colors only the bubbles in high-risk zones', () => {
    render(
      <NewnessRiskMatrix
        projects={[
          withNewness('low', 'base', 'base'),
          withNewness('medium', 'familiar', 'familiar'),
          withNewness('high', 'familiar', 'new'),
          withNewness('very-high', 'new', 'new'),
        ]}
      />,
    );
    const fill = (name: RegExp) => screen.getByRole('img', { name }).getAttribute('fill');
    expect(fill(/^low:/)).toBe('var(--viz-context)');
    expect(fill(/^medium:/)).toBe('var(--viz-context)');
    expect(fill(/^high:/)).toBe('var(--viz-emphasis)');
    expect(fill(/^very-high:/)).toBe('var(--viz-emphasis)');
  });

  it('notes the projects it cannot place', () => {
    render(
      <NewnessRiskMatrix
        projects={[
          withNewness('classified-1', 'base', 'base'),
          withNewness('classified-2', 'new', 'new'),
          withNewness('partial', 'new', undefined),
        ]}
      />,
    );
    const note = screen.getByText(/^1 active project without both newness ratings is not plotted\. Rate/);
    // The link opens the project's form at the rating that is missing.
    expect(within(note).getByRole('link')).toHaveAttribute('href', '/pipeline/partial?edit=market-newness');
  });

  it('names five of many projects to rate, and counts the rest', () => {
    render(<NewnessRiskMatrix projects={Array.from({ length: 7 }, (_, i) => withNewness(`p${i}`, undefined, undefined))} />);
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(['p0', 'p1', 'p2', 'p3', 'p4']);
    expect(screen.getByText(/^7 active projects/)).toHaveTextContent(/p4 and 2 more\.$/);
  });

  it("lists each project's zone in the table", async () => {
    const user = userEvent.setup();
    render(
      <NewnessRiskMatrix
        projects={[
          withNewness('lr-1', 'base', 'base'),
          withNewness('lr-2', 'base', 'familiar'),
          withNewness('hr', 'new', 'new'),
        ]}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Table' }));
    const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1).map((r) =>
      within(r).getAllByRole('cell').map((c) => c.textContent));
    expect(rows.map((r) => r.slice(0, 4))).toEqual([
      ['lr-1', 'Base', 'Base', 'Low Risk'],
      ['lr-2', 'Base', 'Familiar', 'Low Risk'],
      ['hr', 'New', 'New', 'Very High Risk'],
    ]);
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

  it('keeps crowded bubbles inside their cell and below its zone label', () => {
    render(
      <NewnessRiskMatrix
        projects={['a', 'b', 'c'].map((id) => withNewness(id, 'new', 'familiar'))}
      />,
    );

    const num = (el: Element, attr: string) => Number(el.getAttribute(attr));
    for (const id of ['a', 'b', 'c']) {
      const circle = screen.getByRole('img', { name: new RegExp(`^${id}:`) });
      const cell = circle.parentElement!.querySelector('rect')!;
      const label = circle.parentElement!.querySelector('text')!;
      const r = num(circle, 'r');
      expect(num(circle, 'cx') - r).toBeGreaterThanOrEqual(num(cell, 'x'));
      expect(num(circle, 'cx') + r).toBeLessThanOrEqual(num(cell, 'x') + num(cell, 'width'));
      expect(num(circle, 'cy') + r).toBeLessThanOrEqual(num(cell, 'y') + num(cell, 'height'));
      // 10px type: clear the label's descenders, 4px under its baseline.
      expect(num(circle, 'cy') - r).toBeGreaterThanOrEqual(num(label, 'y') + 4);
    }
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
