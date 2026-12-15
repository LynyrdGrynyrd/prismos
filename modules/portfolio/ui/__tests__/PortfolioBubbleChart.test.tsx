import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it, vi } from 'vitest';

// The chart draws at its container's width; jsdom has none, so it draws at its 640px fallback:
// the plot runs x 72 to 616 and y 16 to 352, and the 50% line sits at x 344.
function evaluation(totalScore: number, ps: number) {
  return [{ calculations: { totalScore, ps } }];
}

const projects = [
  {
    id: '1', name: 'Alpha', status: 'active', stage: 'development',
    innovationType: 'incremental',
    financials: { ecv: 2000, resourcesRemaining: 500, productivityIndex: 4 },
    prismEvaluations: evaluation(75, 70),
  },
  {
    // PRISM score above 50 but Ps below 50%, like Robo-Picker (score 50, Ps 35%).
    id: '2', name: 'Beta', status: 'active', stage: 'scoping',
    innovationType: 'transformational',
    financials: { ecv: -100, resourcesRemaining: 300, productivityIndex: -100 / 300 },
    prismEvaluations: evaluation(60, 45),
  },
  {
    id: '3', name: 'Gamma', status: 'killed', stage: 'testing',
    innovationType: 'adjacent',
    financials: { ecv: 1000, resourcesRemaining: 100 },
    prismEvaluations: evaluation(80, 72),
  },
  {
    id: '4', name: 'Delta', status: 'on-hold', stage: 'scoping',
    innovationType: 'adjacent',
    financials: { ecv: 800, resourcesRemaining: 100 },
    prismEvaluations: [],
  },
];

import { PortfolioBubbleChart } from '../PortfolioBubbleChart';

function textAt(label: string) {
  const node = screen.getByText(label);
  return { x: Number(node.getAttribute('x')), y: Number(node.getAttribute('y')) };
}

/** Each bubble is a link to its project; its circle carries the fill and the radius. */
function bubbles() {
  return screen.getAllByRole('link').map((link) => {
    const circle = link.querySelector('circle');
    return { link, fill: circle?.getAttribute('fill'), r: Number(circle?.getAttribute('r')) };
  });
}

describe('PortfolioBubbleChart', () => {
  it('names the one project on the map instead of counting "of 1 Projects" (A-38)', () => {
    const { unmount } = render(<PortfolioBubbleChart projects={[projects[0]] as never} />);
    expect(screen.getByRole('heading', { name: 'Alpha Is a Pearl' })).toBeInTheDocument();
    unmount();
    render(<PortfolioBubbleChart projects={[projects[1]] as never} />);
    expect(screen.getByRole('heading', { name: 'Beta Is Not a Pearl' })).toBeInTheDocument();
  });

  // A-10: bubbles at 80% fill measured 2.4-2.8:1 against the card; marks need 3:1.
  it('draws its bubbles at full strength', () => {
    const { container } = render(<PortfolioBubbleChart projects={projects as never} />);
    expect(container.querySelectorAll('circle[fill-opacity]')).toHaveLength(0);
  });

  it('counts Pearls by Ps and ECV, not by PRISM score', () => {
    render(<PortfolioBubbleChart projects={projects as never} />);

    // Alpha and Beta are plotted; only Alpha has Ps >= 50% and positive ECV.
    expect(screen.getByRole('heading', { name: '1 of 2 Projects Is a Pearl' })).toBeInTheDocument();
  });

  it('keeps active bubbles gray and colors flagged ones', () => {
    const flagged = projects.map((p) => (p.id === '2' ? { ...p, status: 'red-flag' } : p));
    render(<PortfolioBubbleChart projects={flagged as never} />);

    expect(bubbles().map((b) => b.fill)).toEqual(['var(--viz-context)', 'var(--viz-critical)']);
    expect(screen.getByText('Red Flag')).toBeInTheDocument();
  });

  it('names the status beside an on-hold or red-flag bubble, not beside an active one', () => {
    const held = projects.map((p) => (p.id === '2' ? { ...p, status: 'on-hold' } : p));
    render(<PortfolioBubbleChart projects={held as never} />);

    // Beta sits left of the 50% line and below $0, with room to its right.
    expect(screen.getByText('Beta · On Hold')).toBeInTheDocument();
    expect(screen.queryByText(/Alpha ·/)).not.toBeInTheDocument();
  });

  it('shows each legend status as a badge with its icon', () => {
    const flagged = projects.map((p) => (p.id === '2' ? { ...p, status: 'red-flag' } : p));
    render(<PortfolioBubbleChart projects={flagged as never} />);

    const items = within(screen.getByRole('list', { name: 'Status' })).getAllByRole('listitem');
    for (const item of items) expect(item.querySelector('svg.lucide')).not.toBeNull();
  });

  it('lists each plotted project with its quadrant in the table', async () => {
    const user = userEvent.setup();
    render(<PortfolioBubbleChart projects={projects as never} />);

    await user.click(screen.getByRole('button', { name: 'Table' }));
    const rows = within(screen.getByRole('table')).getAllByRole('row').map((r) =>
      within(r).queryAllByRole('cell').map((c) => c.textContent));
    expect(rows.slice(1)).toEqual([
      ['Alpha', 'Pearl', '70%', '$2K', '4.00', '$500', 'Active'],
      ['Beta', 'White Elephant', '45%', '-$100', '-0.33', '$300', 'Active'],
    ]);
  });

  it("places Cooper's quadrants by probability (x) and reward (y)", () => {
    render(<PortfolioBubbleChart projects={projects as never} />);

    const pearls = textAt('Pearls');
    const oysters = textAt('Oysters');
    const bread = textAt('Bread & Butter');
    const elephants = textAt('White Elephants');
    // High probability is right of the 50% line; high reward is at the top.
    expect(pearls.x).toBeGreaterThan(344);
    expect(bread.x).toBeGreaterThan(344);
    expect(oysters.x).toBeLessThan(344);
    expect(elephants.x).toBeLessThan(344);
    expect(oysters.y).toBe(pearls.y);
    expect(bread.y).toBe(elephants.y);
    expect(pearls.y).toBeLessThan(bread.y);
    // Labels sit just inside the plot's top and bottom edges (y 16 to 352),
    // clear of the ECV 0 line, and the left pair starts at the plot's left edge.
    expect(pearls.y).toBe(30);
    expect(bread.y).toBe(346);
    expect(oysters.x).toBe(80);
  });

  it('leaves off a quadrant name too wide for its half of a narrow plot', () => {
    // A 300px container leaves a 204px plot: 102px a side, too narrow for "White Elephants".
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300);
    render(<PortfolioBubbleChart projects={projects as never} />);
    width.mockRestore();

    expect(screen.getByText('Pearls')).toBeInTheDocument();
    expect(screen.getByText('Oysters')).toBeInTheDocument();
    expect(screen.queryByText('White Elephants')).not.toBeInTheDocument();
  });

  it('names the projects it leaves off and carries the Ps disclaimer', () => {
    render(<PortfolioBubbleChart projects={projects as never} />);

    // UX review 2026-12-15: the note counted the project but did not name it.
    expect(screen.getByText(/1 active project without a PRISM score or ECV is not plotted: Delta\./)).toBeInTheDocument();
    expect(screen.getByText(/Ps approximation based on published validation data \(Cooper, 2025\)/)).toBeInTheDocument();
  });

  it('lists only the statuses it plots', () => {
    const flagged = projects.map((p) => (p.id === '2' ? { ...p, status: 'red-flag' } : p));
    render(<PortfolioBubbleChart projects={flagged as never} />);

    const legend = within(screen.getByRole('list', { name: 'Status' }));
    expect(legend.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Active', 'Red Flag']);
  });

  it('drops the legend when every bubble has the same status', () => {
    render(<PortfolioBubbleChart projects={projects as never} />);

    expect(screen.queryByRole('list', { name: 'Status' })).not.toBeInTheDocument();
  });

  it('shows only its title and notes when nothing can be plotted (U-12)', () => {
    render(<PortfolioBubbleChart projects={[projects[3]] as never} />);

    expect(screen.getByRole('heading', { name: 'No Scored Projects to Map' })).toBeInTheDocument();
    expect(screen.getByText(/1 active project without a PRISM score or ECV is not plotted/)).toBeInTheDocument();
    expect(document.querySelector('svg')).toBeNull();
    expect(screen.queryByRole('button', { name: /^(Table|Export PNG)$/ })).not.toBeInTheDocument();
  });

  it('names the chart after its title', () => {
    render(<PortfolioBubbleChart projects={projects as never} />);

    expect(screen.getByRole('group', { name: '1 of 2 Projects Is a Pearl' })).toBeInTheDocument();
  });

  it('links each bubble to its project, named by its quadrant, Ps and ECV', () => {
    render(<PortfolioBubbleChart projects={projects as never} />);

    expect(bubbles().map(({ link }) => [link.getAttribute('aria-label'), link.getAttribute('href')])).toEqual([
      ['Alpha, Pearl: Ps (PRISM estimate) 70%, ECV $2K', '/pipeline/1'],
      ['Beta, White Elephant: Ps (PRISM estimate) 45%, ECV -$100', '/pipeline/2'],
    ]);
  });

  it('sizes bubble area, not radius, by resources remaining', () => {
    render(<PortfolioBubbleChart projects={projects as never} />);

    // Alpha holds the most (500): 600 px². Beta's 300 is 60% of it: 60 + 540 × 0.6 = 384 px².
    const [alpha, beta] = bubbles().map(({ r }) => Math.PI * r * r);
    expect(alpha).toBeCloseTo(600);
    expect(beta).toBeCloseTo(384);
  });

  it('ticks ECV on round amounts that take in $0', () => {
    const ecvTicks = () => [...document.querySelectorAll('text[text-anchor="end"]')].map((t) => t.textContent);
    const { unmount } = render(<PortfolioBubbleChart projects={projects as never} />);
    expect(ecvTicks()).toEqual(['-$500', '$0', '$500', '$1K', '$1.5K', '$2K']);
    unmount();

    // Every ECV positive: the axis still starts at $0, where the reward line runs.
    const positive = projects.map((p) => (p.id === '2' ? { ...p, financials: { ecv: 600, resourcesRemaining: 300 } } : p));
    render(<PortfolioBubbleChart projects={positive as never} />);
    expect(ecvTicks()[0]).toBe('$0');
  });

  it("shows a bubble's details on hover and on focus", async () => {
    const user = userEvent.setup();
    render(<PortfolioBubbleChart projects={projects as never} />);
    const [alpha] = bubbles();

    await user.hover(alpha!.link);
    expect(screen.getByText('PRISM score: 75.0')).toBeInTheDocument();
    await user.unhover(alpha!.link);
    expect(screen.queryByText('PRISM score: 75.0')).not.toBeInTheDocument();

    alpha!.link.focus();
    expect(await screen.findByText('PRISM score: 75.0')).toBeInTheDocument();
  });

  it('keeps the focused bubble ringed when the pointer leaves another', async () => {
    const user = userEvent.setup();
    render(<PortfolioBubbleChart projects={projects as never} />);
    const [alpha, beta] = bubbles();

    alpha!.link.focus();
    await user.hover(beta!.link);
    await user.unhover(beta!.link);
    expect(alpha!.link.querySelector('circle')?.getAttribute('stroke')).toBe('var(--color-foreground)');
    expect(screen.getByText('PRISM score: 75.0')).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(<PortfolioBubbleChart projects={projects as never} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
