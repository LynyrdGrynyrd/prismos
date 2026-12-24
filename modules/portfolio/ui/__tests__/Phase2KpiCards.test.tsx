import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { MATERIALS_GATE_REVIEWS, MATERIALS_PROJECTS } from '@/composition/demo/demo-materials';
import { Phase2KpiCards } from '../Phase2KpiCards';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { RdMetrics } from '@/modules/portfolio/model/rd-metrics';

const rd = vi.hoisted(() => ({ current: null as RdMetrics | null }));
vi.mock('@/modules/portfolio/model/rd-metrics', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/modules/portfolio/model/rd-metrics')>();
  return {
    ...actual,
    calculateRdMetrics: (...args: Parameters<typeof actual.calculateRdMetrics>) => rd.current ?? actual.calculateRdMetrics(...args),
  };
});

/** The metrics the cards compute for the next render. */
function setMetrics(m: RdMetrics): void {
  rd.current = m;
}

beforeEach(() => {
  rd.current = null;
  useStore.setState({ gateReviews: [], isGateReviewsHydrated: true });
});

function metrics(overrides: Partial<RdMetrics> = {}): RdMetrics {
  return {
    killRates: { beforeDevelopment: 0.35, inDevelopment: 0.05 },
    hitRate: 0.6,
    onTimeGateRate: 0.7,
    activeCount: 1,
    killedCount: 0,
    launchedCount: 0,
    ...overrides,
  };
}

describe('Phase2KpiCards', () => {
  it('leaves both kill rates out when there is no project to count (U-12)', () => {
    setMetrics(metrics({ killRates: { beforeDevelopment: 0, inDevelopment: null }, activeCount: 0 }));
    render(<Phase2KpiCards projects={[]} portfolioRevenue={1_000_000} strategicBuckets={[]} npviLookbackYears={5} />);

    expect(screen.queryByText('Killed Before Development')).not.toBeInTheDocument();
    expect(screen.queryByText('Killed in Development or Later')).not.toBeInTheDocument();
  });

  it('renders every performance KPI that has data', () => {
    setMetrics(metrics());
    render(
      <Phase2KpiCards
        projects={[makeProject({ gate: 3 })]}
        portfolioRevenue={1_000_000}
        strategicBuckets={[]}
        npviLookbackYears={5}
      />,
    );

    expect(screen.queryByText('Pipeline Health')).not.toBeInTheDocument();
    expect(screen.getByText('Killed Before Development')).toBeInTheDocument();
    expect(screen.getByText('Killed in Development or Later')).toBeInTheDocument();
    expect(screen.getByText('Hit Rate')).toBeInTheDocument();
    expect(screen.getByText('On-Time Gate Rate')).toBeInTheDocument();
  });

  it('leaves out Median TTM when no project has launched', () => {
    setMetrics(metrics());
    render(
      <Phase2KpiCards
        projects={[makeProject({ gate: 3 })]}
        portfolioRevenue={1_000_000}
        strategicBuckets={[]}
        npviLookbackYears={5}
      />,
    );
    expect(screen.queryByText('Median TTM')).not.toBeInTheDocument();
    expect(screen.queryByText('—')).not.toBeInTheDocument();
  });

  it('renders Median TTM in months when projects have actualLaunchDate', () => {
    const launched = {
      ...makeProject({ gate: 5 }),
      id: 'launched',
      status: 'completed' as const,
      createdAt: '2024-01-01T00:00:00.000Z',
      actualLaunchDate: '2024-12-31',
    };
    setMetrics(metrics());
    render(
      <Phase2KpiCards
        projects={[launched]}
        portfolioRevenue={1_000_000}
        strategicBuckets={[]}
        npviLookbackYears={5}
      />,
    );
    expect(screen.getByText('12 months')).toBeInTheDocument();
  });

  it('leaves out Pipeline Balance when no buckets are configured', () => {
    setMetrics(metrics());
    render(
      <Phase2KpiCards
        projects={[makeProject({ gate: 3 })]}
        portfolioRevenue={1_000_000}
        strategicBuckets={[]}
        npviLookbackYears={5}
      />,
    );
    expect(screen.queryByText('Pipeline Balance')).not.toBeInTheDocument();
  });

  it('leaves out Pipeline Balance for an empty portfolio rather than showing a score', () => {
    setMetrics(metrics());
    render(
      <Phase2KpiCards
        projects={[]}
        portfolioRevenue={1_000_000}
        strategicBuckets={[
          { id: 'b1', name: 'Incremental', targetAllocationPercent: 50 },
          { id: 'b2', name: 'Adjacent', targetAllocationPercent: 50 },
        ]}
        npviLookbackYears={5}
      />,
    );
    expect(screen.queryByText('Pipeline Balance')).not.toBeInTheDocument();
  });

  it('renders Pipeline Balance score percent when buckets present and aligned', () => {
    setMetrics(metrics());
    render(
      <Phase2KpiCards
        projects={[makeProject({ gate: 3 })]}
        portfolioRevenue={1_000_000}
        strategicBuckets={[
          { id: 'b1', name: 'Incremental', targetAllocationPercent: 100 },
        ]}
        npviLookbackYears={5}
      />,
    );
    // 1 incremental project, 1 bucket targeting 100% incremental → perfect alignment
    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it('leaves out both NPVI tiles when portfolio revenue is 0', () => {
    setMetrics(metrics());
    render(
      <Phase2KpiCards
        projects={[makeProject({ gate: 3 })]}
        portfolioRevenue={0}
        strategicBuckets={[]}
        npviLookbackYears={5}
      />,
    );
    expect(screen.queryByText('NPVI')).not.toBeInTheDocument();
    expect(screen.queryByText('Projected NPVI')).not.toBeInTheDocument();
  });

  it('renders kill rate as percentage rounded to integer', () => {
    setMetrics(metrics({ killRates: { beforeDevelopment: 0.336, inDevelopment: 0.05 } }));
    render(
      <Phase2KpiCards
        projects={[]}
        portfolioRevenue={0}
        strategicBuckets={[]}
        npviLookbackYears={5}
      />,
    );
    expect(screen.getByText('34%')).toBeInTheDocument();
  });

  it('leaves out Hit Rate when it is null (no post-launch reviews)', () => {
    setMetrics(metrics({ hitRate: null }));
    render(
      <Phase2KpiCards
        projects={[]}
        portfolioRevenue={0}
        strategicBuckets={[]}
        npviLookbackYears={5}
      />,
    );
    expect(screen.queryByText('Hit Rate')).not.toBeInTheDocument();
  });

  it('leaves out On-Time Gate Rate when it is null (insufficient gate-date data)', () => {
    setMetrics(metrics({ onTimeGateRate: null }));
    render(
      <Phase2KpiCards
        projects={[]}
        portfolioRevenue={0}
        strategicBuckets={[]}
        npviLookbackYears={5}
      />,
    );
    expect(screen.queryByText('On-Time Gate Rate')).not.toBeInTheDocument();
  });

  describe('On-Time Gate Rate from the gate reviews (G-08)', () => {
    const hffr = MATERIALS_PROJECTS.find((p) => p.id === 'proj-hffr-pa6')!;
    const { loadGateReviews } = useStore.getState();

    afterEach(() => {
      vi.useRealTimers();
      useStore.setState({ gateReviews: [], isGateReviewsHydrated: false, loadGateReviews });
    });

    it("dates each gate by its Go: HFFR is on time at Gate 3, late at Gate 4", () => {
      vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-09T12:00:00') });
      useStore.setState({ gateReviews: MATERIALS_GATE_REVIEWS, isGateReviewsHydrated: true });

      render(<Phase2KpiCards projects={[hffr]} portfolioRevenue={0} strategicBuckets={[]} npviLookbackYears={5} />);

      expect(screen.getByText('On-Time Gate Rate').parentElement!.nextElementSibling).toHaveTextContent('50%');
    });

    it('leaves the card out until the gate reviews have loaded', () => {
      // Without reviews, chemically recycled PE's overdue Gate 4 alone would read 0%.
      const chem = MATERIALS_PROJECTS.find((p) => p.id === 'proj-chem-recycled-pe')!;
      vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-09T12:00:00') });
      useStore.setState({ gateReviews: [], isGateReviewsHydrated: false, loadGateReviews: () => new Promise<void>(() => {}) });

      render(<Phase2KpiCards projects={[chem]} portfolioRevenue={0} strategicBuckets={[]} npviLookbackYears={5} />);

      expect(screen.queryByText('On-Time Gate Rate')).not.toBeInTheDocument();
    });
  });

  it('computes its metrics from the projects', () => {
    render(
      <Phase2KpiCards
        projects={[makeProject({ gate: 3 })]}
        portfolioRevenue={500_000}
        strategicBuckets={[]}
        npviLookbackYears={5}
      />,
    );
    expect(screen.getByText('Killed Before Development')).toBeInTheDocument();
  });
});

// Research pass 2026-12-15: early kills are the gates working, so that tile carries no status;
// kills once Development starts are flagged above 10% (report 03; PDI/APQC average 20%, top quartile 5%).
describe('Kill rates split where Development starts', () => {
  const late = () => screen.getByText('Killed in Development or Later').closest('.border-l-4')!;
  const early = () => screen.getByText('Killed Before Development').closest('.border-l-4')!;

  it('flags late kills above 10% in its icon and its hint alike', () => {
    setMetrics(metrics({ killRates: { beforeDevelopment: 0, inDevelopment: 0.13 } }));
    render(<Phase2KpiCards projects={[]} portfolioRevenue={1_000_000} strategicBuckets={[]} npviLookbackYears={5} />);
    expect(late()).toHaveTextContent('13%');
    expect(late()).toHaveTextContent('Needs attention');
    expect(late()).toHaveTextContent('Above the 10% mark');
    expect(late()).toHaveClass('border-l-warning');
  });

  it('reads the whole percent shown: 10.4% shows 10% and is on track', () => {
    setMetrics(metrics({ killRates: { beforeDevelopment: 0, inDevelopment: 0.104 } }));
    render(<Phase2KpiCards projects={[]} portfolioRevenue={1_000_000} strategicBuckets={[]} npviLookbackYears={5} />);
    expect(late()).toHaveTextContent('10%');
    expect(late()).toHaveTextContent('On track');
    expect(late()).toHaveTextContent('At or below the 10% mark');
  });

  it('gives early kills no status, and leaves the late tile out until a project reaches Development', () => {
    setMetrics(metrics({ killRates: { beforeDevelopment: 0.4, inDevelopment: null } }));
    render(<Phase2KpiCards projects={[]} portfolioRevenue={1_000_000} strategicBuckets={[]} npviLookbackYears={5} />);
    expect(early()).toHaveTextContent('40%');
    expect(early()).not.toHaveTextContent(/On track|Needs attention/);
    expect(screen.queryByText('Killed in Development or Later')).not.toBeInTheDocument();
  });
});

describe('each tile says what it measures in its sources popover (UX review 2026-12-15)', () => {
  it('defines Hit Rate and Pipeline Balance', async () => {
    setMetrics(metrics());
    render(<Phase2KpiCards projects={[]} portfolioRevenue={1_000_000} strategicBuckets={[]} npviLookbackYears={5} />);
    const sourcesOf = (title: string) =>
      within(screen.getByText(title).closest('.border-l-4') as HTMLElement).getByRole('button', { name: /^Show \d+ sources?$/ });
    fireEvent.focus(sourcesOf('Hit Rate'));
    expect(screen.getByRole('tooltip')).toHaveTextContent(/launched projects whose post-launch review met their targets/);
  });
});

describe('every tile bands the whole percent it shows (U-21)', () => {
  it('reads a 49.6% hit rate, shown as 50%, as strong', () => {
    setMetrics(metrics({ hitRate: 0.496 }));
    render(<Phase2KpiCards projects={[]} portfolioRevenue={1_000_000} strategicBuckets={[]} npviLookbackYears={5} />);
    const tile = screen.getByText('Hit Rate').closest('.border-l-4')!;
    expect(tile).toHaveTextContent('50%');
    expect(tile).toHaveTextContent('On track');
  });
});

describe('NPVI tile: the shared band, on the whole percent it shows', () => {
  // The launch must stay inside the 5-year lookback whatever today is.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-09T12:00:00') });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function launchedEarning(amount: number) {
    const base = makeProject({ gate: 5 });
    return {
      ...base,
      id: `launched-${amount}`,
      status: 'completed' as const,
      actualLaunchDate: '2025-06-30',
      financials: { ...base.financials, cashFlows: [{ year: 1, amount }] },
    };
  }
  const tile = () => screen.getByText('NPVI', { exact: true }).closest('.border-l-4')!;

  it('reads 24.6%, shown as 25%, as best-in-class, and names the 25-32% band', () => {
    render(<Phase2KpiCards projects={[launchedEarning(246_000)]} portfolioRevenue={1_000_000} strategicBuckets={[]} npviLookbackYears={5} />);
    expect(tile()).toHaveTextContent('25%');
    expect(tile()).toHaveClass('border-l-success');
    expect(tile()).toHaveTextContent('best-in-class: 25-32%');
  });

  it('reads 22% as average and 15% as under-performing', () => {
    const { unmount } = render(<Phase2KpiCards projects={[launchedEarning(220_000)]} portfolioRevenue={1_000_000} strategicBuckets={[]} npviLookbackYears={5} />);
    expect(tile()).toHaveClass('border-l-warning');
    unmount();
    render(<Phase2KpiCards projects={[launchedEarning(150_000)]} portfolioRevenue={1_000_000} strategicBuckets={[]} npviLookbackYears={5} />);
    expect(tile()).toHaveClass('border-l-destructive');
  });
});

describe('On-Time Gate Rate and Pipeline Balance say what mark they missed (A-29)', () => {
  const tile = (title: string) => screen.getByText(title).closest('.border-l-4')!;

  it('reads a 44% on-time rate as at or below the 60% mark, and 70% as above it', () => {
    setMetrics(metrics({ onTimeGateRate: 0.44 }));
    const { unmount } = render(<Phase2KpiCards projects={[]} portfolioRevenue={1_000_000} strategicBuckets={[]} npviLookbackYears={5} />);
    expect(tile('On-Time Gate Rate')).toHaveTextContent('Needs attention');
    expect(tile('On-Time Gate Rate')).toHaveTextContent('At or below the 60% mark (PrismOS convention)');
    unmount();

    setMetrics(metrics({ onTimeGateRate: 0.7 }));
    render(<Phase2KpiCards projects={[]} portfolioRevenue={1_000_000} strategicBuckets={[]} npviLookbackYears={5} />);
    expect(tile('On-Time Gate Rate')).toHaveTextContent('Above the 60% mark (PrismOS convention)');
  });

  it('reads a perfect balance as at the 80% mark, and a missed bucket as below the floor', () => {
    setMetrics(metrics());
    const project = makeProject({ gate: 3 });
    const { unmount } = render(
      <Phase2KpiCards projects={[project]} portfolioRevenue={1_000_000} strategicBuckets={[{ id: 'b1', name: 'Incremental', targetAllocationPercent: 100 }]} npviLookbackYears={5} />,
    );
    expect(tile('Pipeline Balance')).toHaveTextContent('At or above the 80% mark (PrismOS convention)');
    unmount();

    render(
      <Phase2KpiCards
        projects={[project]}
        portfolioRevenue={1_000_000}
        strategicBuckets={[
          { id: 'b1', name: 'Incremental', targetAllocationPercent: 0 },
          { id: 'b2', name: 'Radical', targetAllocationPercent: 100 },
        ]}
        npviLookbackYears={5}
      />,
    );
    expect(tile('Pipeline Balance')).toHaveTextContent('Off track');
    expect(tile('Pipeline Balance')).toHaveTextContent('Below the 50% floor (PrismOS convention)');
  });
});
