import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { PostLaunchReview } from '@/modules/gates/model/post-launch-review';
import { resetPrismProjectWriteQueueForTests } from '@/modules/projects/state';
import { PostLaunchReviews } from '../PostLaunchReviews';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const project = makeProject({ stage: 'post-launch', gateNumber: 5, status: 'completed', postLaunchReviewComplete: true, hitRateMet: true });
const review = (id: string, overrides: Partial<PostLaunchReview> = {}): PostLaunchReview => ({
  id, projectId: project.id, reviewType: 'initial', metFinancialObjectives: false, reviewedBy: 'B. Reviewer', reviewedAt: '2026-06-01',
  createdAt: '2026-06-01T00:00:00.000Z', updatedAt: '2026-06-01T00:00:00.000Z', ...overrides,
});
const initial = review('plr-1', { lessonsLearned: 'Sample two months earlier.', lessonTags: ['timeline', 'sampling'] });
const final = review('plr-2', {
  reviewType: 'final', metFinancialObjectives: true, reviewedAt: '2027-02-01',
  projectedRevenue12m: 1_000_000, actualRevenue12m: 1_200_000, retrospectiveNotes: 'Book the line first.',
});

beforeEach(() => {
  useStore.setState({ prismProjects: [project], gateReviews: [], postLaunchReviews: [initial, final], isPostLaunchReviewsHydrated: true });
});
const show = (disabled = false) => render(<PostLaunchReviews projectId={project.id} disabled={disabled} />);

describe('PostLaunchReviews', () => {
  it('shows each review of the project, latest first, with its results and lessons', async () => {
    useStore.setState({ postLaunchReviews: [initial, final, review('other', { projectId: 'other', lessonsLearned: 'Not ours.' })] });
    const { container } = show();
    const text = screen.getByRole('region', { name: 'Post-Launch Reviews' }).textContent;
    expect(text.indexOf('Feb 1, 2027')).toBeLessThan(text.indexOf('Jun 1, 2026'));
    expect(screen.getByText('20.0% above plan')).toBeInTheDocument();
    for (const lesson of ['Sample two months earlier.', 'timeline · sampling', 'Book the line first.']) expect(screen.getByText(lesson)).toBeInTheDocument();
    expect(screen.queryByText('Not ours.')).toBeNull();
    expect(screen.getByRole('link', { name: 'Print the Final review of Feb 1, 2027' })).toHaveAttribute('href', '/pipeline/proj-1/one-pager?review=plr-2');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('shows nothing before the first review', () => {
    useStore.setState({ postLaunchReviews: [] });
    expect(show().container).toBeEmptyDOMElement();
  });

  it('opens a review to correct it, and saves the change', async () => {
    const user = userEvent.setup();
    onTestFinished(() => resetPrismProjectWriteQueueForTests());
    show();
    await user.click(screen.getByRole('button', { name: 'Edit the Initial review of Jun 1, 2026' }));
    const lessons = await screen.findByLabelText('Lessons Learned');
    await user.clear(lessons);
    await user.type(lessons, 'Sample first.');
    await user.click(screen.getByRole('button', { name: 'Save Review' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText('Sample first.')).toBeInTheDocument();
    expect(screen.queryByText('Sample two months earlier.')).toBeNull();
  });

  it('deletes a review after a confirm that says the project reopens', async () => {
    const user = userEvent.setup();
    onTestFinished(() => resetPrismProjectWriteQueueForTests());
    show();
    await user.click(screen.getByRole('button', { name: 'Delete the Final review of Feb 1, 2027' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Delete the Final review of Feb 1, 2027?' });
    expect(confirm).toHaveTextContent('The project becomes active again.');
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(useStore.getState().postLaunchReviews.map((r) => r.id)).toEqual(['plr-1']);
    expect(useStore.getState().prismProjects[0]).toMatchObject({ status: 'active' });
    await waitFor(() => expect(screen.getByRole('region', { name: 'Post-Launch Reviews' })).toHaveFocus());
  });

  it('offers no change while the project is edited, or to a role that may not make it', () => {
    const { unmount } = show(true);
    expect(screen.queryByRole('button')).toBeNull();
    unmount();
    useStore.setState({ viewerRole: 'viewer' });
    onTestFinished(() => useStore.setState({ viewerRole: null }));
    show();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getAllByRole('link')).toHaveLength(2);
  });
});
