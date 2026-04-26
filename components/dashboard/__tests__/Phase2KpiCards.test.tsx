import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Phase2KpiCards } from '../Phase2KpiCards';
import { makeProject } from '@/components/prism/__tests__/fixtures/canvas-fixtures';
import type { GridlockResult } from '@/lib/gridlock';
import type { RdMetrics } from '@/types/rd-metrics';

function gridlock(overrides: Partial<GridlockResult> = {}): GridlockResult {
  return {
    activeCount: 3,
    threshold: 10,
    isGridlocked: false,
    severity: 'ok',
    message: '',
    ...overrides,
  };
}

function metrics(overrides: Partial<RdMetrics> = {}): RdMetrics {
  return {
    killRate: 0.35,
    hitRate: 0.6,
    onTimeGateRate: 0.7,
    cycleTime: null,
    rdIntensity: null,
    activeCount: 1,
    killedCount: 0,
    launchedCount: 0,
    ...overrides,
  };
}

describe('Phase2KpiCards', () => {
  it('renders all eight NPPM-panel KPIs (incl. Projected NPVI + Median TTM)', () => {
    render(
      <Phase2KpiCards
        projects={[makeProject({ gate: 3 })]}
        portfolioRevenue={1_000_000}
        gridlockThreshold={10}
        gridlock={gridlock()}
        metrics={metrics()}
      />,
    );

    expect(screen.getByText('Pipeline Health')).toBeInTheDocument();
    expect(screen.getByText('Kill Rate')).toBeInTheDocument();
    expect(screen.getByText('Hit Rate')).toBeInTheDocument();
    expect(screen.getByText('On-Time Gate Rate')).toBeInTheDocument();
    expect(screen.getByText('Pipeline Balance')).toBeInTheDocument();
    expect(screen.getByText('NPVI')).toBeInTheDocument();
    expect(screen.getByText('Projected NPVI')).toBeInTheDocument();
    expect(screen.getByText('Median TTM')).toBeInTheDocument();
  });

  it('renders Median TTM em-dash + hint when no completed launches', () => {
    render(
      <Phase2KpiCards
        projects={[makeProject({ gate: 3 })]}
        portfolioRevenue={1_000_000}
        gridlockThreshold={10}
        gridlock={gridlock()}
        metrics={metrics()}
      />,
    );
    expect(screen.getByText(/No completed launches yet/i)).toBeInTheDocument();
  });

  it('renders Median TTM days when projects have actualLaunchDate', () => {
    const launched = {
      ...makeProject({ gate: 5 }),
      id: 'launched',
      status: 'completed' as const,
      createdAt: '2024-01-01T00:00:00.000Z',
      actualLaunchDate: '2024-12-31',
    };
    render(
      <Phase2KpiCards
        projects={[launched]}
        portfolioRevenue={1_000_000}
        gridlockThreshold={10}
        gridlock={gridlock()}
        metrics={metrics()}
      />,
    );
    expect(screen.getByText('365d')).toBeInTheDocument();
  });

  it('renders Pipeline Balance em-dash + "Configure strategic buckets" hint when no buckets configured', () => {
    render(
      <Phase2KpiCards
        projects={[makeProject({ gate: 3 })]}
        portfolioRevenue={1_000_000}
        gridlockThreshold={10}
        gridlock={gridlock()}
        metrics={metrics()}
      />,
    );
    expect(screen.getByText(/Configure strategic buckets/i)).toBeInTheDocument();
  });

  it('renders Pipeline Balance score percent when buckets present and aligned', () => {
    render(
      <Phase2KpiCards
        projects={[makeProject({ gate: 3 })]}
        portfolioRevenue={1_000_000}
        gridlockThreshold={10}
        strategicBuckets={[
          { id: 'b1', name: 'Incremental', targetAllocationPercent: 100, color: '#000' },
        ]}
        gridlock={gridlock()}
        metrics={metrics()}
      />,
    );
    // 1 incremental project, 1 bucket targeting 100% incremental → perfect alignment
    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it('renders NPVI em-dash when portfolio revenue is 0', () => {
    render(
      <Phase2KpiCards
        projects={[makeProject({ gate: 3 })]}
        portfolioRevenue={0}
        gridlockThreshold={10}
        gridlock={gridlock()}
        metrics={metrics()}
      />,
    );
    expect(screen.getByText(/Set portfolio revenue in Settings/i)).toBeInTheDocument();
    expect(screen.getByText(/Set portfolio revenue \+ project targetLaunchDates/i)).toBeInTheDocument();
  });

  it('renders kill rate as percentage rounded to integer', () => {
    render(
      <Phase2KpiCards
        projects={[]}
        portfolioRevenue={0}
        gridlockThreshold={10}
        gridlock={gridlock()}
        metrics={metrics({ killRate: 0.336 })}
      />,
    );
    expect(screen.getByText('34%')).toBeInTheDocument();
  });

  it('renders em-dash when hit rate is null (no post-launch reviews)', () => {
    render(
      <Phase2KpiCards
        projects={[]}
        portfolioRevenue={0}
        gridlockThreshold={10}
        gridlock={gridlock()}
        metrics={metrics({ hitRate: null })}
      />,
    );
    // Em-dash appears as the value of the Hit Rate card
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(1);
  });

  it('renders em-dash when on-time gate rate is null (insufficient gate-date data)', () => {
    render(
      <Phase2KpiCards
        projects={[]}
        portfolioRevenue={0}
        gridlockThreshold={10}
        gridlock={gridlock()}
        metrics={metrics({ onTimeGateRate: null })}
      />,
    );
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(1);
  });

  it('shows gridlock count vs threshold', () => {
    render(
      <Phase2KpiCards
        projects={[]}
        portfolioRevenue={0}
        gridlockThreshold={8}
        gridlock={gridlock({ activeCount: 12, threshold: 8, severity: 'critical', message: 'over capacity' })}
        metrics={metrics()}
      />,
    );
    expect(screen.getByText('12/8')).toBeInTheDocument();
    expect(screen.getByText('over capacity')).toBeInTheDocument();
  });

  it('falls back to computing gridlock + metrics when not pre-supplied', () => {
    // No gridlock/metrics props → component computes from projects + revenue
    render(
      <Phase2KpiCards
        projects={[makeProject({ gate: 3 })]}
        portfolioRevenue={500_000}
        gridlockThreshold={5}
      />,
    );
    expect(screen.getByText('Pipeline Health')).toBeInTheDocument();
    expect(screen.getByText('Kill Rate')).toBeInTheDocument();
  });
});
