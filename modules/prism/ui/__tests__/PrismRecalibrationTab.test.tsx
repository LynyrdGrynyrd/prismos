import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { useStore } from '@/composition/store';
import { PrismRecalibrationTab } from '../PrismRecalibrationTab';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject } from '@/modules/projects/model';
import type { PrismEvaluationModel } from '@/modules/projects/model';
import type { PostLaunchReview } from '@/modules/gates/model';

function evaluation(mainScores: Record<string, number>): PrismEvaluationModel {
  return {
    id: `eval-${Math.random().toString(36).slice(2, 8)}`,
    projectId: 'p',
    name: 'Latest',
    mode: 'individual',
    raters: [],
    raterScores: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    calculations: {
      mainScores,
      scoredCriteria: 7,
      totalScore: 0,
      ps: 0,
      psModel: 'lookup',
    },
  };
}

function project(id: string, paScore: number): PrismProject {
  const base = makeProject({ gate: 5 });
  return {
    ...base,
    id,
    name: id,
    prismEvaluations: [evaluation({ PA: paScore, MA: 5, LMS: 5, LTS: 5, CNL: 5, TF: 5, EF: 5 })],
  };
}

function review(projectId: string, met: boolean, reviewType: 'initial' | 'final' = 'final'): PostLaunchReview {
  return {
    id: `plr-${projectId}-${reviewType}`,
    projectId,
    reviewType,
    metFinancialObjectives: met,
    reviewedBy: 'Board',
    reviewedAt: '2026-09-01T00:00:00.000Z',
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
  };
}

/** `count` projects scoring PA high that met their objectives, and `count` scoring it low that did not. */
function polarized(count: number) {
  const projects: PrismProject[] = [];
  const reviews: PostLaunchReview[] = [];
  for (let i = 0; i < count; i++) {
    projects.push(project(`h${i}`, 9), project(`l${i}`, 2));
    reviews.push(review(`h${i}`, true), review(`l${i}`, false));
  }
  useStore.setState({ prismProjects: projects, postLaunchReviews: reviews });
}

describe('PrismRecalibrationTab', () => {
  beforeEach(() => {
    useStore.setState({ prismProjects: [], postLaunchReviews: [], isPostLaunchReviewsHydrated: true });
  });

  it('says in one line that it is a PrismOS convention (U-23)', () => {
    render(<PrismRecalibrationTab />);
    expect(screen.getByText('PrismOS convention, not a Cooper method.')).toBeInTheDocument();
    expect(screen.queryByText(/Cooper has not published/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Each criterion needs/i)).not.toBeInTheDocument();
  });

  // Handoff block 5: an Initial review, months before the outcome, resolves nothing.
  it('counts projects with a Final post-launch review, not an Initial one', () => {
    useStore.setState({
      prismProjects: [project('a', 9), project('b', 2)],
      postLaunchReviews: [review('a', true), review('b', false, 'initial')],
    });
    render(<PrismRecalibrationTab />);
    expect(screen.getByText(/Reviewed projects: 1/)).toBeInTheDocument();
  });

  it('says when no project has a Final review yet', () => {
    useStore.setState({ prismProjects: [project('a', 9)], postLaunchReviews: [review('a', true, 'initial')] });
    render(<PrismRecalibrationTab />);
    expect(screen.getByText('No project has a Final post-launch review yet.')).toBeInTheDocument();
  });

  // Owner default A5: counts, not a green "High" on a difference that small samples cannot carry.
  it('shows the counts and no suggestion below 10 projects a bucket, and no confidence badge', () => {
    polarized(9);
    render(<PrismRecalibrationTab />);

    expect(screen.getAllByText('n=18: 9 of 9 high met, 0 of 9 low met').length).toBeGreaterThan(0);
    expect(screen.queryByLabelText(/Suggested (increase|decrease)/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: /Confidence/i })).not.toBeInTheDocument();
    for (const label of ['High', 'Med', 'Low']) expect(screen.queryByText(label)).not.toBeInTheDocument();
  });

  // Review of PR 2: the counts were stated as fact before the reviews had loaded.
  it('states no count until the post-launch reviews have loaded', () => {
    useStore.setState({ isPostLaunchReviewsHydrated: false, loadPostLaunchReviews: vi.fn(() => new Promise<void>(() => {})) });
    render(<PrismRecalibrationTab />);
    expect(screen.queryByText(/Reviewed projects/)).not.toBeInTheDocument();
    expect(screen.queryByText(/No project has a Final/)).not.toBeInTheDocument();
  });

  it('says when Final reviews exist but no reviewed project has a complete scorecard', () => {
    const unscored = { ...project('a', 9), prismEvaluations: [] };
    useStore.setState({ prismProjects: [unscored], postLaunchReviews: [review('a', true)] });
    render(<PrismRecalibrationTab />);
    expect(screen.getByText('No project with a Final post-launch review has a complete PRISM scorecard yet.')).toBeInTheDocument();
  });

  it('loads the post-launch reviews when they are not loaded yet', () => {
    const loadPostLaunchReviews = vi.fn(async () => {});
    useStore.setState({ isHydrated: true, isPostLaunchReviewsHydrated: false, loadPostLaunchReviews });
    render(<PrismRecalibrationTab />);
    expect(loadPostLaunchReviews).toHaveBeenCalled();
  });

  describe('table layout (C-16, C-22, C-33)', () => {
    function withSuggestions() {
      polarized(10);
      return render(<PrismRecalibrationTab />);
    }

    it('renders the per-criterion table with its columns', () => {
      withSuggestions();
      for (const name of [/Criterion/i, /Current/i, /Suggested/i, /Predictive/i, /Sample/i]) {
        expect(screen.getByRole('columnheader', { name })).toBeInTheDocument();
      }
      expect(screen.getAllByText(/Product Advantage/).length).toBeGreaterThan(0);
    });

    it('titles the suggestions as a section, in the one heading rhythm (C-16)', () => {
      withSuggestions();
      expect(screen.getByRole('heading', { level: 2, name: 'Per-criterion suggestions' })).toBeInTheDocument();
    });

    it('scrolls the table in a region the keyboard can reach (C-22)', async () => {
      const { container } = withSuggestions();
      const region = screen.getByRole('region', { name: 'Per-criterion suggestions' });
      expect(region).toHaveAttribute('tabindex', '0');
      expect(region).toHaveClass('overflow-x-auto', 'focus-visible:ring-2');
      expect(region).toContainElement(screen.getByRole('table'));
      expect(await axe(container)).toHaveNoViolations();
    });

    it('lines the table up with the card title (C-33)', () => {
      withSuggestions();
      expect(screen.getByRole('columnheader', { name: /Criterion/i })).toHaveClass('pl-6');
      expect(screen.getAllByRole('cell')[0]).toHaveClass('pl-6');
    });

    it('shows direction icon "Suggested increase" when suggested > current', () => {
      withSuggestions();
      expect(screen.getByLabelText(/Suggested increase/i)).toBeInTheDocument();
    });
  });
});
