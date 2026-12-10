import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { PrismProject, PrismProjectStatus } from '@/modules/projects/model';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { labelize } from '@/shared/lib/format-utils';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/' }));

const store = vi.hoisted(() => ({
  prismProjects: [] as unknown[],
  gateReviews: [] as unknown[],
  isGateReviewsHydrated: true,
  loadGateReviews: () => Promise.resolve(),
}));
vi.mock('@/composition/store', () => ({
  useStore: (selector: (state: typeof store) => unknown) => selector(store),
}));

vi.mock('recharts', () => {
  const React = require('react');
  return {
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
    ScatterChart: ({ children }: { children: React.ReactNode }) => React.createElement('svg', null, children),
    Scatter: ({ children }: { children: React.ReactNode }) => React.createElement('g', null, children),
    Cell: ({ fill }: { fill: string }) => React.createElement('circle', { 'data-testid': 'bubble', fill }),
    XAxis: () => null,
    YAxis: () => null,
    ZAxis: () => null,
    Tooltip: () => null,
    ReferenceLine: () => null,
    LabelList: () => null,
    useXAxisScale: () => (v: number) => v,
    useYAxisScale: () => (v: number) => -v,
    usePlotArea: () => ({ x: 10, y: 20, width: 500, height: 300 }),
  };
});

import { ProjectGridView } from '@/modules/projects/ui/ProjectGridView';
import { PortfolioBubbleChart } from '../PortfolioBubbleChart';

/** The tier each status takes (ux-showcase U-28). */
const TIER: Record<PrismProjectStatus, string> = {
  active: 'neutral',
  'on-hold': 'warning',
  'red-flag': 'danger',
  killed: 'neutral',
  completed: 'success',
};
const BADGE_TIER: Record<string, string> = {
  'bg-slate-100': 'neutral',
  'bg-amber-100': 'warning',
  'bg-rose-100': 'danger',
  'bg-emerald-100': 'success',
};
const FILL_TIER: Record<string, string> = {
  'var(--viz-context)': 'neutral',
  'var(--viz-warning)': 'warning',
  'var(--viz-critical)': 'danger',
};

function scored(status: PrismProjectStatus): PrismProject {
  return makeProject({
    status,
    prismEvaluations: [{
      id: 'e1', projectId: 'proj-1', name: 'Baseline', mode: 'individual', raters: [], raterScores: [],
      calculations: { mainScores: {}, scoredCriteria: 7, totalScore: 72.5, ps: 66, psModel: 'lookup' },
      createdAt: '2025-01-01T00:00:00Z', updatedAt: '2025-01-01T00:00:00Z',
    }],
  });
}

function gridBadgeTier(status: PrismProjectStatus): string | undefined {
  store.prismProjects = [scored(status)];
  const { unmount } = render(<ProjectGridView searchQuery="" stageFilter={[]} innovationTypeFilter={[]} statusFilter={[]} />);
  const row = screen.getByText('Test Project').closest('tr')!;
  const classes = within(row).getByText(labelize(status)).className.split(' ');
  unmount();
  return classes.map((c) => BADGE_TIER[c]).find(Boolean);
}

function mapTier(status: PrismProjectStatus): string | undefined {
  const { unmount } = render(<PortfolioBubbleChart projects={[scored(status)]} />);
  const fill = screen.getByTestId('bubble').getAttribute('fill') ?? '';
  unmount();
  return FILL_TIER[fill];
}

describe('project status colors', () => {
  it.each(Object.entries(TIER))('the grid badge for %s is %s', (status, tier) => {
    expect(gridBadgeTier(status as PrismProjectStatus)).toBe(tier);
  });

  it.each(['active', 'on-hold', 'red-flag'] as const)('the Portfolio Map paints %s in the tier of its badge', (status) => {
    expect({ badge: gridBadgeTier(status), map: mapTier(status) }).toEqual({ badge: TIER[status], map: TIER[status] });
  });
});
