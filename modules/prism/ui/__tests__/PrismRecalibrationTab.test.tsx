import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { useStore } from '@/composition/store';
import { PrismRecalibrationTab } from '../PrismRecalibrationTab';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject } from '@/modules/projects/model';
import type { PrismEvaluationModel } from '@/modules/projects/model';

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

function project(opts: {
  id: string;
  postLaunchReviewComplete?: boolean;
  hitRateMet?: boolean | undefined;
  paScore: number;
}): PrismProject {
  const base = makeProject({ gate: 5 });
  return {
    ...base,
    id: opts.id,
    name: opts.id,
    postLaunchReviewComplete: opts.postLaunchReviewComplete ?? false,
    ...(opts.hitRateMet === undefined ? {} : { hitRateMet: opts.hitRateMet }),
    prismEvaluations: [evaluation({ PA: opts.paScore, MA: 5, LMS: 5, LTS: 5, CNL: 5, TF: 5, EF: 5 })],
  };
}

describe('PrismRecalibrationTab', () => {
  beforeEach(() => {
    useStore.setState({ prismProjects: [] });
  });

  it('says in one line that it is a PrismOS convention (U-23)', () => {
    render(<PrismRecalibrationTab />);
    expect(screen.getByText('PrismOS convention, not a Cooper method.')).toBeInTheDocument();
    expect(screen.queryByText(/Cooper has not published/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Each criterion needs/i)).not.toBeInTheDocument();
  });

  it('shows reviewed-projects count', () => {
    useStore.setState({
      prismProjects: [
        project({ id: 'a', postLaunchReviewComplete: true, hitRateMet: true, paScore: 9 }),
      ],
    });
    render(<PrismRecalibrationTab />);
    expect(screen.getByText(/Reviewed projects: 1/)).toBeInTheDocument();
  });

  it('shows "no data yet" empty state when no criterion has both buckets', () => {
    useStore.setState({
      prismProjects: [
        project({ id: 'only-high', postLaunchReviewComplete: true, hitRateMet: true, paScore: 9 }),
      ],
    });
    render(<PrismRecalibrationTab />);
    expect(screen.getByText(/No criterion has enough post-launch data yet/i)).toBeInTheDocument();
  });

  it('renders the per-criterion table when at least one suggestion exists', () => {
    const projects: PrismProject[] = [];
    for (let i = 0; i < 5; i++) {
      projects.push(project({ id: `h${i}`, postLaunchReviewComplete: true, hitRateMet: true, paScore: 9 }));
      projects.push(project({ id: `l${i}`, postLaunchReviewComplete: true, hitRateMet: false, paScore: 2 }));
    }
    useStore.setState({ prismProjects: projects });
    render(<PrismRecalibrationTab />);

    // Table column headers
    expect(screen.getByRole('columnheader', { name: /Criterion/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Current/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Suggested/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Predictive/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Confidence/i })).toBeInTheDocument();

    // PA (the criterion with bucketed data) should have a non-em-dash suggestion
    expect(screen.getAllByText(/Product Advantage/).length).toBeGreaterThan(0);
  });

  it('shows confidence badge "Med" with bucket sizes 5-9', () => {
    const projects: PrismProject[] = [];
    for (let i = 0; i < 5; i++) {
      projects.push(project({ id: `h${i}`, postLaunchReviewComplete: true, hitRateMet: true, paScore: 9 }));
      projects.push(project({ id: `l${i}`, postLaunchReviewComplete: true, hitRateMet: false, paScore: 2 }));
    }
    useStore.setState({ prismProjects: projects });
    render(<PrismRecalibrationTab />);

    expect(screen.getAllByText('Med').length).toBeGreaterThan(0);
  });

  describe('table layout (C-16, C-22, C-33)', () => {
    function withSuggestions() {
      const projects: PrismProject[] = [];
      for (let i = 0; i < 5; i++) {
        projects.push(project({ id: `h${i}`, postLaunchReviewComplete: true, hitRateMet: true, paScore: 9 }));
        projects.push(project({ id: `l${i}`, postLaunchReviewComplete: true, hitRateMet: false, paScore: 2 }));
      }
      useStore.setState({ prismProjects: projects });
      return render(<PrismRecalibrationTab />);
    }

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

    it('lines the table up with the card title and sets badges in text-xs (C-33)', () => {
      withSuggestions();
      expect(screen.getByRole('columnheader', { name: /Criterion/i })).toHaveClass('pl-6');
      expect(screen.getAllByRole('cell')[0]).toHaveClass('pl-6');
      const badge = screen.getAllByText('Med')[0]!;
      expect(badge).toHaveClass('text-xs');
      expect(badge).not.toHaveClass('text-[10px]');
    });
  });

  it('shows direction icon "Suggested increase" when suggested > current', () => {
    const projects: PrismProject[] = [];
    for (let i = 0; i < 5; i++) {
      projects.push(project({ id: `h${i}`, postLaunchReviewComplete: true, hitRateMet: true, paScore: 9 }));
      projects.push(project({ id: `l${i}`, postLaunchReviewComplete: true, hitRateMet: false, paScore: 2 }));
    }
    useStore.setState({ prismProjects: projects });
    render(<PrismRecalibrationTab />);

    expect(screen.getByLabelText(/Suggested increase/i)).toBeInTheDocument();
  });
});
