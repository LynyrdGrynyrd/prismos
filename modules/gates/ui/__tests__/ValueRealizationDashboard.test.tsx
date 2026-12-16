import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '@/composition/store';
import { DEMO_PROJECTS } from '@/composition/demo/demo-portfolio';
import { applyPatch } from '@/shared/lib/patch';
import type { PostLaunchReview } from '@/modules/gates/model/post-launch-review';
import { ValueRealizationDashboard } from '../ValueRealizationDashboard';

const cleanBurn = DEMO_PROJECTS.find((p) => p.id === 'proj-cleanburn')!;

const review: PostLaunchReview = {
  id: 'plr-1',
  projectId: 'proj-launched',
  reviewType: 'final',
  projectedRevenue12m: 1_000_000,
  actualRevenue12m: 800_000,
  metFinancialObjectives: false,
  reviewedBy: 'Reviewer',
  reviewedAt: '2026-12-01',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

describe('ValueRealizationDashboard', () => {
  beforeEach(() => {
    useStore.setState({
      isPostLaunchReviewsHydrated: true,
      postLaunchReviews: [review],
      prismProjects: [
        // Reviewed before review records existed: flags only, no record.
        { ...cleanBurn, postLaunchReviewComplete: true, hitRateMet: true },
        { ...cleanBurn, id: 'proj-launched', name: 'Launched With Record', postLaunchReviewComplete: true, hitRateMet: false },
        applyPatch({ ...cleanBurn, id: 'proj-due', name: 'Review Due', postLaunchReviewComplete: false }, { hitRateMet: undefined }),
      ],
    });
  });

  it('takes each status from the project flags, record or not', () => {
    render(<ValueRealizationDashboard />);

    const status = (name: string) => within(screen.getByRole('row', { name: new RegExp(name) })).getByText(
      /Objectives Met|Objectives Missed|Pending Review/,
    ).textContent;
    expect(status('CleanBurn Combustion Catalyst')).toBe('Objectives Met');
    expect(status('Launched With Record')).toBe('Objectives Missed');
    expect(status('Review Due')).toBe('Pending Review');
    expect(within(screen.getByRole('row', { name: /Launched With Record/ })).getByText('-20.0%')).toBeInTheDocument();
  });

  it('scrolls the launched-projects table in a region the keyboard can reach (DS-11)', () => {
    render(<ValueRealizationDashboard />);
    const region = screen.getByRole('region', { name: 'Launched projects table' });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(region).toContainElement(screen.getByRole('table', { name: 'Launched projects value realization' }));
  });

  it('leaves hit rate to the Portfolio performance tiles', () => {
    render(<ValueRealizationDashboard />);

    expect(screen.queryByText('Hit Rate')).toBeNull();
  });

  it('shows no cost variance when no review recorded costs, rather than 0%', () => {
    render(<ValueRealizationDashboard />);

    expect(screen.getByText('Avg Revenue Variance')).toBeInTheDocument();
    expect(screen.queryByText('Avg Cost Variance')).toBeNull();
  });

  it('uses the shared KPI card: revenue variance has a status icon with its text (U-21)', () => {
    render(<ValueRealizationDashboard />);
    const card = screen.getByText('Avg Revenue Variance').closest('.border-l-4')!;
    expect(card.querySelector('svg')).not.toBeNull();
    expect(card).toHaveTextContent(/On track|Off track/);
  });
});

