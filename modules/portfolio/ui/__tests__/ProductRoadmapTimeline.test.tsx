import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProductRoadmapTimeline } from '../ProductRoadmapTimeline';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject, InnovationType } from '@/modules/projects/model';
import { applyPatch } from '@/shared/lib/patch';

function withDates(
  id: string,
  innovationType: InnovationType,
  createdAt: string,
  targetLaunchDate?: string,
  actualLaunchDate?: string,
): PrismProject {
  return applyPatch(
    { ...makeProject({ gate: 3 }), id, name: id, innovationType, createdAt },
    { targetLaunchDate, actualLaunchDate },
  );
}

/** The scrolling timeline's SVG, named by the chart's title. */
function timeline() {
  return within(screen.getByRole('region', { name: 'Product roadmap' })).getByRole('img');
}

const NOTHING_TO_DRAW = 'No Open or Launched Project Has a Launch Date';

describe('ProductRoadmapTimeline', () => {
  it('with no launch dates, keeps its frame and says so in the title, with no instructions', () => {
    render(<ProductRoadmapTimeline projects={[withDates('a', 'incremental', '2024-01-01T00:00:00Z')]} />);
    expect(screen.getByRole('figure', { name: NOTHING_TO_DRAW })).toBeInTheDocument();
    expect(screen.queryByText(/Set a Target Launch Date/i)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Table' })).toBeNull();
  });

  // Projected bars at 55% fill measured 1.5-2.5:1 against the card; marks need 3:1.
  it('draws a projected bar as a full-strength dashed outline, a launched one solid', () => {
    render(
      <ProductRoadmapTimeline
        projects={[
          withDates('projected', 'incremental', '2024-01-01T00:00:00Z', '2027-06-30'),
          withDates('launched', 'adjacent', '2023-01-01T00:00:00Z', '2024-06-30', '2024-06-30'),
        ]}
      />,
    );
    const bars = timeline().querySelectorAll('rect[stroke-dasharray]');
    expect(bars.length).toBeGreaterThan(0);
    for (const bar of bars) {
      expect(bar.getAttribute('fill')).toBe('var(--color-card)');
      expect(bar.getAttribute('fill-opacity')).toBeNull();
    }
    expect(timeline().querySelectorAll('rect[fill-opacity]')).toHaveLength(0);
  });

  it('renders the SVG roadmap when at least one project has a launch date', () => {
    render(
      <ProductRoadmapTimeline
        projects={[
          withDates('alpha', 'incremental', '2024-01-01T00:00:00Z', '2024-12-31'),
        ]}
      />,
    );
    expect(timeline()).toBeInTheDocument();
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
    expect(screen.getByText('Incremental')).toBeInTheDocument();
    expect(screen.getByText('Adjacent')).toBeInTheDocument();
    expect(screen.getByText('Transformational')).toBeInTheDocument();
  });

  it('pins lane and project names to the left edge of the scrolling timeline, so they stay in view', () => {
    render(
      <ProductRoadmapTimeline
        projects={[
          withDates('alpha', 'incremental', '2024-01-01T00:00:00Z', '2024-12-31'),
          withDates('beta', 'radical', '2024-01-01T00:00:00Z', '2025-12-31'),
        ]}
      />,
    );
    const scroller = screen.getByRole('region', { name: 'Product roadmap' });
    const names = screen.getByText('Incremental').closest('svg')!;
    for (const name of ['Radical', 'alpha', 'beta']) expect(names).toContainElement(screen.getByText(name));
    // A sticky column, opaque so the bars scroll under it, apart from the scrolling time axis.
    expect(names).toHaveClass('sticky', 'left-0', 'bg-card');
    expect(names).toHaveAttribute('aria-hidden', 'true');
    expect(names).not.toContainElement(timeline());
    expect(within(timeline()).getAllByText(/^Q\d '\d\d$/).length).toBeGreaterThan(0);
    expect(scroller).toContainElement(names);
  });

  it('omits a group label when no projects belong to that innovation type', () => {
    render(
      <ProductRoadmapTimeline
        projects={[withDates('inc', 'incremental', '2024-01-01T00:00:00Z', '2024-12-31')]}
      />,
    );
    expect(screen.queryByText('Adjacent')).toBeNull();
    expect(screen.queryByText('Transformational')).toBeNull();
  });

  it('labels types by their group rows, with no separate legend', () => {
    render(
      <ProductRoadmapTimeline
        projects={[withDates('trans', 'transformational', '2024-01-01T00:00:00Z', '2024-12-31')]}
      />,
    );
    expect(screen.getAllByText('Transformational')).toHaveLength(1);
    expect(screen.queryByText(/Innovation type:/)).toBeNull();
  });

  describe('title and today line', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-12-09T12:00:00Z'));
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('names the next projected launch and draws today', () => {
      render(
        <ProductRoadmapTimeline
          projects={[
            withDates('later', 'adjacent', '2025-01-01T00:00:00Z', '2027-09-30'),
            withDates('sooner', 'incremental', '2025-01-01T00:00:00Z', '2027-02-15'),
            withDates('done', 'incremental', '2024-01-01T00:00:00Z', '2025-06-30', '2025-06-01'),
          ]}
        />,
      );
      expect(screen.getByRole('heading', { name: "Next Launch: sooner, Q1 '27" })).toBeInTheDocument();
      const svg = timeline();
      expect(within(svg).getByText('Today')).toBeInTheDocument();
    });

    it('places today and each bar end inside its own quarter', () => {
      render(
        <ProductRoadmapTimeline
          projects={[withDates('mid', 'incremental', '2026-10-15T12:00:00Z', '2027-03-15')]}
        />,
      );
      const svg = timeline();
      // Quarter labels and the Today label sit 4px right of their lines.
      const lineX = (label: string) => Number(within(svg).getByText(label).getAttribute('x')) - 4;
      const bar = svg.querySelector('rect')!;
      const barEnd = Number(bar.getAttribute('x')) + Number(bar.getAttribute('width'));
      expect(lineX('Today')).toBeGreaterThan(lineX("Q4 '26"));
      expect(lineX('Today')).toBeLessThan(lineX("Q1 '27"));
      expect(barEnd).toBeGreaterThan(lineX("Q1 '27"));
      expect(barEnd).toBeLessThan(lineX("Q2 '27"));
    });

    it('names its SVG with the chart title', () => {
      render(<ProductRoadmapTimeline projects={[withDates('sooner', 'incremental', '2025-01-01T00:00:00Z', '2027-02-15')]} />);
      expect(screen.getByRole('img', { name: "Next Launch: sooner, Q1 '27" })).toBe(timeline());
    });

    it('dates each bar as the table does, on the calendar day stored, west of UTC too', () => {
      vi.stubEnv('TZ', 'America/Los_Angeles');
      try {
        render(
          <ProductRoadmapTimeline
            projects={[withDates('pcr', 'incremental', '2025-03-10T12:00:00Z', '2027-02-01')]}
          />,
        );
        expect(timeline().querySelector('rect title')?.textContent).toBe('pcr: Mar 10, 2025 → Feb 1, 2027 (projected)');
      } finally {
        vi.unstubAllEnvs();
      }
    });

    it('leads with launches past their target date', () => {
      render(
        <ProductRoadmapTimeline
          projects={[
            withDates('late', 'adjacent', '2025-01-01T00:00:00Z', '2026-10-31'),
            withDates('next', 'incremental', '2025-01-01T00:00:00Z', '2027-02-15'),
          ]}
        />,
      );
      expect(screen.getByRole('heading', { name: 'late Is Past Its Target Launch' })).toBeInTheDocument();
    });

    it('leaves a killed project that never launched out of the title, the bars and the table, and keeps one on hold and one killed after its launch', async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const at = (status: PrismProject['status'], ...dates: Parameters<typeof withDates>): PrismProject => ({ ...withDates(...dates), status });
      render(
        <ProductRoadmapTimeline
          projects={[
            // Late or next, it would lead the title.
            at('killed', 'dropped late', 'radical', '2025-01-01T00:00:00Z', '2026-10-31'),
            at('killed', 'dropped next', 'incremental', '2025-01-01T00:00:00Z', '2027-01-15'),
            at('on-hold', 'waiting', 'incremental', '2025-01-01T00:00:00Z', '2027-02-15'),
            at('killed', 'withdrawn', 'incremental', '2024-01-01T00:00:00Z', '2025-06-30', '2025-06-01'),
          ]}
        />,
      );
      expect(screen.getByRole('heading', { name: "Next Launch: waiting, Q1 '27" })).toBeInTheDocument();
      expect([...timeline().querySelectorAll('rect title')].map((title) => title.textContent?.split(':')[0])).toEqual(['waiting', 'withdrawn']);
      expect(screen.queryByText('Radical')).toBeNull();
      await user.click(screen.getByRole('button', { name: 'Table' }));
      const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell').map((cell) => cell.textContent));
      expect(rows.map(([name, , , , status]) => [name, status])).toEqual([['waiting', 'Projected'], ['withdrawn', 'Launched']]);
    });

    it('says so when only killed projects have a launch date', () => {
      render(<ProductRoadmapTimeline projects={[{ ...withDates('dropped', 'incremental', '2025-01-01T00:00:00Z', '2027-01-15'), status: 'killed' }]} />);
      expect(screen.getByRole('figure', { name: NOTHING_TO_DRAW })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Table' })).toBeNull();
    });

    it('lists each project with its launch status in the table', async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(
        <ProductRoadmapTimeline
          projects={[
            withDates('late', 'adjacent', '2025-01-01T00:00:00Z', '2026-10-31'),
            withDates('next', 'incremental', '2025-01-01T00:00:00Z', '2027-02-15'),
            withDates('done', 'incremental', '2024-01-01T00:00:00Z', '2025-06-30', '2025-06-01'),
          ]}
        />,
      );
      await user.click(screen.getByRole('button', { name: 'Table' }));
      const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1).map((r) =>
        within(r).getAllByRole('cell').map((c) => c.textContent));
      expect(rows).toEqual([
        ['late', 'Adjacent', 'Jan 1, 2025', 'Oct 31, 2026', 'Past target'],
        ['next', 'Incremental', 'Jan 1, 2025', 'Feb 15, 2027', 'Projected'],
        ['done', 'Incremental', 'Jan 1, 2024', 'Jun 1, 2025', 'Launched'],
      ]);
    });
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
    expect(screen.getByText(/project-with-a-really-…|…/)).toBeInTheDocument();
  });

  it('on a phone cuts names to 12 characters, keeping the full name as a title', () => {
    const wide = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 375 });
    try {
      render(
        <ProductRoadmapTimeline
          projects={[withDates('Chemically Recycled PE Film Grade', 'incremental', '2024-01-01T00:00:00Z', '2024-12-31')]}
        />,
      );
      const label = [...document.querySelectorAll('text')].find((t) => t.textContent?.includes('…'))!;
      expect(label.lastChild?.textContent).toBe('Chemically…');
      expect(label.querySelector('title')?.textContent).toBe('Chemically Recycled PE Film Grade');
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: wide });
    }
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
    expect(screen.getByText('valid')).toBeInTheDocument();
    expect(screen.queryByText('invalid')).toBeNull();
  });

  it('prefers actualLaunchDate over targetLaunchDate when both are set (launched bar)', () => {
    render(
      <ProductRoadmapTimeline
        projects={[
          withDates('launched', 'incremental', '2024-01-01T00:00:00Z', '2024-12-31', '2024-09-15'),
        ]}
      />,
    );
    const svg = timeline();
    // Title contains "launched" tag
    expect(svg.outerHTML).toMatch(/\(launched\)/);
  });

  it('renders quarter headers (e.g. Q1 \'24)', () => {
    render(
      <ProductRoadmapTimeline
        projects={[withDates('a', 'incremental', '2024-01-01T00:00:00Z', '2024-12-31')]}
      />,
    );
    const svg = timeline();
    expect(within(svg).getByText("Q1 '24")).toBeInTheDocument();
  });

  describe('the room it has', () => {
    const { ResizeObserver: real } = globalThis;
    afterEach(() => {
      globalThis.ResizeObserver = real;
    });

    /** Draws in a box this wide; returns the width of the drawing beside the names. */
    function drawnWidth(width: number): number {
      const box = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(width);
      globalThis.ResizeObserver = class {
        fit: ResizeObserverCallback;
        constructor(fit: ResizeObserverCallback) {
          this.fit = fit;
        }
        observe() {
          this.fit([], this);
        }
        unobserve() {}
        disconnect() {}
      };
      // 18 quarters, from Q1 2024 to Q2 2028.
      const { container, unmount } = render(<ProductRoadmapTimeline projects={[withDates('Long', 'adjacent', '2024-01-15T00:00:00Z', '2028-05-01')]} />);
      const svg = container.querySelector('svg[role="img"]')!;
      const drawn = Number(svg.getAttribute('width'));
      unmount();
      box.mockRestore();
      return drawn;
    }

    it('shows every quarter without scrolling when they fit, and scrolls when they would be too narrow to read', () => {
      expect(drawnWidth(1100) + 180).toBeLessThanOrEqual(1100);
      expect(drawnWidth(500) + 180).toBeGreaterThan(500);
      expect(drawnWidth(4000)).toBe(drawnWidth(5000));
    });
  });

  it('prints every quarter and bar within the paper, naming as many quarters as fit', () => {
    // 30 quarters: far wider than a page at the width they have on screen.
    render(<ProductRoadmapTimeline projects={[withDates('Long', 'adjacent', '2022-01-15T00:00:00Z', '2029-05-01')]} />);
    const labels = () => within(timeline()).getAllByText(/^Q\d '\d\d$/);
    expect(labels()).toHaveLength(31);
    act(() => void window.dispatchEvent(new Event('beforeprint')));
    const names = screen.getByText('Long').closest('svg')!;
    const width = Number(timeline().getAttribute('width'));
    expect(Number(names.getAttribute('width')) + width).toBeLessThanOrEqual(664);
    const bar = timeline().querySelector('rect')!;
    expect(Number(bar.getAttribute('x')) + Number(bar.getAttribute('width'))).toBeLessThan(width);
    const at = labels().map((label) => Number(label.getAttribute('x')));
    expect(at.length).toBeGreaterThan(5);
    for (const [i, x] of at.entries()) expect((at[i + 1] ?? width + 4) - x).toBeGreaterThanOrEqual(44);
    act(() => void window.dispatchEvent(new Event('afterprint')));
    expect(labels()).toHaveLength(31);
  });

  it('starts a bar at the start date someone entered, not on the day the record was made', () => {
    const project = { ...withDates('Older', 'adjacent', '2026-06-01T00:00:00Z', '2028-05-01'), startDate: '2024-02-01' };
    render(<ProductRoadmapTimeline projects={[project]} />);
    expect(screen.getByText("Q1 '24")).toBeInTheDocument();
  });
});
