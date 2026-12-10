import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { GateCondition, GateReviewRecord } from '@/modules/gates/model/gate-review';
import { ConditionsBadge, todayIso } from '../GateConditions';

function review(id: string, conditions: GateCondition[], createdAt = '2026-02-24T10:00:00.000Z'): GateReviewRecord {
  return {
    id, projectId: 'p1', gateNumber: 3, reviewDate: createdAt.slice(0, 10), attendees: [], deliverables: [],
    decision: 'conditional-go', rationale: 'Go, on conditions.', mustMeet: [], shouldMeet: [], conditions, createdAt, updatedAt: createdAt,
  };
}

const overdue: GateCondition = { id: 'c1', text: 'Plant trial at the converter', owner: 'Priya', dueDate: '2026-09-30' };
const open: GateCondition = { id: 'c2', text: 'Feedstock contract signed', owner: 'Ingrid', dueDate: '2027-01-31' };

describe('ConditionsBadge', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-10T12:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  function renderBadge(reviews: GateReviewRecord[], status: 'active' | 'killed' = 'active') {
    useStore.setState({ gateReviews: reviews, isGateReviewsHydrated: true });
    return render(<ConditionsBadge project={makeProject({ id: 'p1', status })} />);
  }

  it('names overdue conditions first, with an icon', async () => {
    const { container } = renderBadge([review('g3', [overdue, open])]);
    const badge = screen.getByText('1 condition overdue');
    expect(badge.closest('span')?.querySelector('svg')).not.toBeNull();
    expect(screen.queryByText(/open/)).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('counts open conditions when none is overdue', () => {
    renderBadge([review('g3', [open, { ...open, id: 'c3' }])]);
    expect(screen.getByText('2 conditions open')).toBeInTheDocument();
  });

  it('shows nothing when every condition is met, or the project is killed', () => {
    const { unmount } = renderBadge([review('g3', [{ ...overdue, metAt: '2026-10-01T09:00:00.000Z' }])]);
    expect(document.body.textContent).toBe('');
    unmount();
    renderBadge([review('g3', [overdue])], 'killed');
    expect(document.body.textContent).toBe('');
  });

  it("takes today in the user's time zone: 8:30pm on Dec 10 in New York is still Dec 10", () => {
    vi.stubEnv('TZ', 'America/New_York');
    vi.setSystemTime(new Date('2026-12-11T01:30:00Z'));
    try {
      expect(todayIso()).toBe('2026-12-10');
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('follows a condition restated at a later gate', () => {
    renderBadge([review('g3', [overdue]), review('g4', [{ ...overdue, dueDate: '2027-02-28' }], '2026-11-01T10:00:00.000Z')]);
    expect(screen.getByText('1 condition open')).toBeInTheDocument();
  });
});
