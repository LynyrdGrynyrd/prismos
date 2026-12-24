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
  'bg-muted': 'neutral',
  'bg-warning/10': 'warning',
  'bg-destructive/10': 'danger',
  'bg-success/10': 'success',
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
  const project = scored(status);
  store.prismProjects = [project];
  const { unmount } = render(<ProjectGridView projects={[project]} sort="name" direction="asc" onSort={() => {}} />);
  const row = screen.getByText('Test Project').closest('tr')!;
  // Once under the name on a narrow screen, once in its column.
  const classes = within(row).getAllByText(labelize(status))[0]!.className.split(' ');
  unmount();
  return classes.map((c) => BADGE_TIER[c]).find(Boolean);
}

function mapTier(status: PrismProjectStatus): string | undefined {
  const { unmount } = render(<PortfolioBubbleChart projects={[scored(status)]} />);
  const fill = screen.getByRole('link').querySelector('circle')?.getAttribute('fill') ?? '';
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
