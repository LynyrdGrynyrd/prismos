import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { MATERIALS_GATE_REVIEWS, MATERIALS_PROJECTS } from '@/composition/demo/demo-materials';
import { Phase2KpiCards } from '../Phase2KpiCards';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { RdMetrics } from '@/modules/portfolio/model/rd-metrics';

const NONE = { count: 0, of: 0 };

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
    killRates: { beforeDevelopment: { count: 7, of: 20 }, inDevelopment: { count: 1, of: 20 } },
    hitRate: { count: 6, of: 10 },
    onTimeGateRate: { count: 7, of: 10 },
    ...overrides,
  };
}

describe('Phase2KpiCards', () => {
  it('leaves both kill rates out when there is no project to count (U-12)', () => {
    setMetrics(metrics({ killRates: { beforeDevelopment: NONE, inDevelopment: NONE } }));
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

  it('leaves out Months to Market (Median) when no project has launched', () => {
    setMetrics(metrics());
    render(
      <Phase2KpiCards
        projects={[makeProject({ gate: 3 })]}
        portfolioRevenue={1_000_000}
        strategicBuckets={[]}
        npviLookbackYears={5}
      />,
    );
    expect(screen.queryByText('Months to Market (Median)')).not.toBeInTheDocument();
    expect(screen.queryByText('—')).not.toBeInTheDocument();
  });

  it('shows the median months to market once a project has launched', () => {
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
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('1 launch')).toBeInTheDocument();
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
    setMetrics(metrics({ killRates: { beforeDevelopment: { count: 42, of: 125 }, inDevelopment: NONE } }));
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

  it('leaves out Hit Rate with no post-launch review', () => {
    setMetrics(metrics({ hitRate: NONE }));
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

  it('leaves out On-Time Gate Rate with no gate to count', () => {
    setMetrics(metrics({ onTimeGateRate: NONE }));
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
    setMetrics(metrics({ killRates: { beforeDevelopment: NONE, inDevelopment: { count: 13, of: 100 } } }));
    render(<Phase2KpiCards projects={[]} portfolioRevenue={1_000_000} strategicBuckets={[]} npviLookbackYears={5} />);
    expect(late()).toHaveTextContent('13%');
    expect(late()).toHaveTextContent('Needs attention');
    expect(late()).toHaveTextContent('Above the 10% mark');
    expect(late()).toHaveClass('border-l-warning');
  });

  it('reads the whole percent shown: 5 of 48, 10.4%, shows 10% and is on track', () => {
    setMetrics(metrics({ killRates: { beforeDevelopment: NONE, inDevelopment: { count: 5, of: 48 } } }));
    render(<Phase2KpiCards projects={[]} portfolioRevenue={1_000_000} strategicBuckets={[]} npviLookbackYears={5} />);
    expect(late()).toHaveTextContent('10%');
    expect(late()).toHaveTextContent('On track');
    expect(late()).toHaveTextContent('At or below the 10% mark');
  });

  it('gives early kills no status, and leaves the late tile out until a project reaches Development', () => {
    setMetrics(metrics({ killRates: { beforeDevelopment: { count: 4, of: 10 }, inDevelopment: NONE } }));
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

describe('every tile shows what it rests on, and gives no verdict on fewer than 5 cases', () => {
  const tile = (title: string) => screen.getByText(title, { exact: true }).closest('.border-l-4')!;
  const show = (overrides: Partial<RdMetrics>) => {
    setMetrics(metrics(overrides));
    render(<Phase2KpiCards projects={[]} portfolioRevenue={0} strategicBuckets={[]} npviLookbackYears={5} />);
  };

  it('counts the cases under each rate', () => {
    show({});
    expect(tile('Killed Before Development')).toHaveTextContent('7 of 20 projects');
    expect(tile('Killed in Development or Later')).toHaveTextContent('1 of 20 projects that reached it');
    expect(tile('Hit Rate')).toHaveTextContent('6 of 10 launches');
    expect(tile('On-Time Gate Rate')).toHaveTextContent('7 of 10 gates');
  });

  it('gives a hit rate of 1 of 1, or 4 of 4, no color, icon or mark', () => {
    show({ hitRate: { count: 1, of: 1 }, killRates: { beforeDevelopment: NONE, inDevelopment: { count: 4, of: 4 } } });
    expect(tile('Hit Rate')).toHaveTextContent(/100%1 of 1 launch$/);
    for (const title of ['Hit Rate', 'Killed in Development or Later']) {
      expect(tile(title)).toHaveClass('border-l-muted-foreground/40');
      expect(tile(title)).not.toHaveTextContent(/On track|Needs attention|Off track|mark|average/);
    }
  });

  it('reads a hit rate from 5 launches on against the 61% average, on the whole percent it shows', () => {
    // 14 of 23 is 60.87%, shown as 61%.
    show({ hitRate: { count: 14, of: 23 } });
    expect(tile('Hit Rate')).toHaveTextContent('On track');
    expect(tile('Hit Rate')).toHaveTextContent('14 of 23 launches. At or above the 61% average');
  });

  it('flags a hit rate below the average', () => {
    show({ hitRate: { count: 3, of: 5 } });
    expect(tile('Hit Rate')).toHaveTextContent('Needs attention');
    expect(tile('Hit Rate')).toHaveTextContent('3 of 5 launches. Below the 61% average');
  });

  it('marks nothing against a benchmark no research note holds: on-time gates and pipeline balance carry no verdict', () => {
    setMetrics(metrics({ onTimeGateRate: { count: 30, of: 100 } }));
    const projects = Array.from({ length: 6 }, (_, i) => ({ ...makeProject({ gate: 3 }), id: `p${i}` }));
    render(
      <Phase2KpiCards
        projects={projects}
        portfolioRevenue={0}
        strategicBuckets={[
          { id: 'b1', name: 'Incremental', targetAllocationPercent: 0 },
          { id: 'b2', name: 'Radical', targetAllocationPercent: 100 },
        ]}
        npviLookbackYears={5}
      />,
    );
    expect(tile('Pipeline Balance')).toHaveTextContent('6 projects against 2 targets');
    for (const title of ['On-Time Gate Rate', 'Pipeline Balance']) {
      expect(tile(title)).toHaveClass('border-l-muted-foreground/40');
      expect(tile(title)).not.toHaveTextContent(/PrismOS convention|floor|mark/);
    }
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

  /** `launches` launches that earn `amount` a year between them. */
  function launchedEarning(amount: number, launches = 5) {
    const base = makeProject({ gate: 5 });
    return Array.from({ length: launches }, (_, i) => ({
      ...base,
      id: `launched-${i}`,
      status: 'completed' as const,
      actualLaunchDate: '2025-06-30',
      financials: { ...base.financials, cashFlows: [{ year: 1, amount: amount / launches }] },
    }));
  }
  const tile = () => screen.getByText('NPVI', { exact: true }).closest('.border-l-4')!;

  it('reads 24.6%, shown as 25%, as best-in-class, and names the 25-32% band', () => {
    render(<Phase2KpiCards projects={launchedEarning(246_000)} portfolioRevenue={1_000_000} strategicBuckets={[]} npviLookbackYears={5} />);
    expect(tile()).toHaveTextContent('25%');
    expect(tile()).toHaveClass('border-l-success');
    expect(tile()).toHaveTextContent('Best in class: 25-32%');
  });

  it('says its sales come from forecasts, and gives 4 launches no verdict', () => {
    render(<Phase2KpiCards projects={launchedEarning(246_000, 4)} portfolioRevenue={1_000_000} strategicBuckets={[]} npviLookbackYears={5} />);
    expect(tile()).toHaveTextContent(/25%4 launches in the last 5 years\. Sales read from forecast cash flow$/);
    expect(tile()).toHaveClass('border-l-muted-foreground/40');
  });

  it('says the projected NPVI weighs each planned launch by its chance', () => {
    const base = makeProject({ gate: 3 });
    const planned = { ...base, targetLaunchDate: '2027-06-01', financials: { ...base.financials, cashFlows: [{ year: 1, amount: 500_000 }] } };
    render(<Phase2KpiCards projects={[planned]} portfolioRevenue={1_000_000} strategicBuckets={[]} npviLookbackYears={5} />);
    expect(screen.getByText('Projected NPVI').closest('.border-l-4')).toHaveTextContent(
      '1 launch planned in the next 5 years, each weighed by its chance. Sales read from forecast cash flow',
    );
  });

  it('reads 22% as average and 15% as under-performing', () => {
    const { unmount } = render(<Phase2KpiCards projects={launchedEarning(220_000)} portfolioRevenue={1_000_000} strategicBuckets={[]} npviLookbackYears={5} />);
    expect(tile()).toHaveClass('border-l-warning');
    unmount();
    render(<Phase2KpiCards projects={launchedEarning(150_000)} portfolioRevenue={1_000_000} strategicBuckets={[]} npviLookbackYears={5} />);
    expect(tile()).toHaveClass('border-l-destructive');
  });
});
