import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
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
  it('with nothing to map, keeps its frame and says so in the title, with no instructions', () => {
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

  /** Each bubble's project, in the order of the cells, with its mark. */
  const bubbles = () =>
    screen.getAllByRole('link').map((link) => {
      const mark = link.querySelector<HTMLElement>('[style*="background"]')!;
      return { name: link.textContent, href: link.getAttribute('href'), fill: mark.style.background, size: parseFloat(mark.style.width) };
    });

  it('names every bubble, each a link to its project, however crowded its cell', () => {
    const crowd = Array.from({ length: 15 }, (_, i) => withNewness(`Crowded Project With a Long Name ${i}`, 'new', 'familiar'));
    render(<NewnessRiskMatrix projects={[...crowd, withNewness('alone', 'base', 'base')]} />);
    const cell = screen.getByRole('list', { name: 'High Risk: new technology, familiar market' });
    expect(within(cell).getAllByRole('link').map((link) => link.textContent)).toEqual(crowd.map((p) => p.name));
    expect(bubbles().find(({ name }) => name === 'alone')?.href).toBe('/pipeline/alone');
  });

  // Muted text measured 4.27:1 in light and 4.08:1 in dark on the darkest cell.
  it('writes the zone names in the text color, which the tint of the cells leaves readable', () => {
    render(<NewnessRiskMatrix projects={[withNewness('a', 'base', 'base'), withNewness('b', 'new', 'new')]} />);
    for (const zone of ['Low Risk', 'Medium Risk', 'High Risk', 'Very High Risk']) {
      for (const label of screen.getAllByText(zone)) expect(label, zone).not.toHaveClass('text-muted-foreground');
    }
  });

  it('names the matrix after its chart title', () => {
    render(<NewnessRiskMatrix projects={[withNewness('a', 'base', 'base'), withNewness('b', 'new', 'new')]} />);
    expect(screen.getByRole('group', { name: '1 of 2 Projects Is High Risk by Newness' })).toBeInTheDocument();
    expect(screen.getByText('Bubble area: resources remaining')).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(<NewnessRiskMatrix projects={[withNewness('a', 'base', 'base'), withNewness('b', 'new', 'new')]} />);
    expect(await axe(container)).toHaveNoViolations();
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
    expect(screen.getByRole('heading', { name: '1 of 3 Projects Is High Risk by Newness' })).toBeInTheDocument();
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
    expect(screen.getByRole('heading', { name: '2 of 3 Projects Are High Risk by Newness' })).toBeInTheDocument();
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
    expect(Object.fromEntries(bubbles().map(({ name, fill }) => [name, fill]))).toEqual({
      low: 'var(--viz-context)',
      medium: 'var(--viz-context)',
      high: 'var(--viz-emphasis)',
      'very-high': 'var(--viz-emphasis)',
    });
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
    expect(bubbles().map(({ name }) => name)).toEqual(['live-b', 'live-a']);
  });

  it('sizes bubble area, not radius, by resources remaining', () => {
    const sized = (id: string, resourcesRemaining: number): PrismProject => {
      const project = withNewness(id, 'base', 'new');
      return { ...project, financials: { ...project.financials, resourcesRemaining } };
    };
    render(<NewnessRiskMatrix projects={[sized('big', 400_000), sized('quarter', 100_000)]} />);

    const [big, quarter] = bubbles().map(({ size }) => size);
    // A quarter of the resources is a quarter of the area: half the diameter.
    expect(quarter! / big!).toBeCloseTo(0.5, 2);
  });
});
