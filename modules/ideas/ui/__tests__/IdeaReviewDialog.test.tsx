import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localStorageDAL } from '@/composition/data/dal-client';
import { useStore } from '@/composition/store';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import { IdeaReviewDialog } from '../IdeaReviewDialog';

const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: toastError } }));

const STAMP = '2026-12-01T00:00:00.000Z';
const IDEA: IdeaModel = {
  id: 'idea-1',
  title: 'Bio-based plasticizer',
  description: 'Replace phthalates in flexible PVC.',
  submittedBy: 'Alice',
  submittedAt: STAMP,
  status: 'under-review',
  createdAt: STAMP,
  updatedAt: STAMP,
};

describe('IdeaReviewDialog', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetDALForTests();
    setDAL(localStorageDAL);
    useStore.setState({ prismProjects: [], prismIdeas: [IDEA] });
    toastError.mockClear();
  });

  afterEach(() => resetDALForTests());

  it('creates one project when Promote is clicked twice', async () => {
    const user = userEvent.setup();
    render(<IdeaReviewDialog idea={IDEA} open onOpenChange={() => {}} />);

    const promote = screen.getByRole('button', { name: 'Promote to Project' });
    await user.click(promote);
    await user.click(promote);

    const { prismProjects, prismIdeas } = useStore.getState();
    expect(prismProjects).toHaveLength(1);
    expect(prismIdeas[0]?.promotedToProjectId).toBe(prismProjects[0]?.id);
    expect(toastError).toHaveBeenCalledWith('This idea is already a project');
  });
});

describe('IdeaReviewDialog errors (C-06)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetDALForTests();
    setDAL(localStorageDAL);
    useStore.setState({ prismProjects: [], prismIdeas: [IDEA] });
    toastError.mockClear();
  });

  afterEach(() => resetDALForTests());

  it('shows an empty title under the field, focuses it and promotes nothing', async () => {
    const user = userEvent.setup();
    render(<IdeaReviewDialog idea={IDEA} open onOpenChange={() => {}} />);
    const title = screen.getByRole('textbox', { name: 'Title' });

    await user.clear(title);
    await user.click(screen.getByRole('button', { name: 'Promote to Project' }));

    expect(title).toHaveFocus();
    expect(title).toHaveAttribute('aria-invalid', 'true');
    expect(title).toHaveAccessibleDescription('Title cannot be empty.');
    expect(toastError).not.toHaveBeenCalled();
    expect(useStore.getState().prismProjects).toEqual([]);
  });

  it('shows a missing decline reason under the reason and focuses it', async () => {
    const user = userEvent.setup();
    render(<IdeaReviewDialog idea={IDEA} open onOpenChange={() => {}} />);

    await user.click(screen.getByRole('button', { name: 'Decline' }));
    await user.click(screen.getByRole('button', { name: 'Confirm Decline' }));

    const reason = screen.getByRole('textbox', { name: /Reason for declining/ });
    expect(reason).toHaveFocus();
    expect(reason).toBeRequired();
    expect(reason).toHaveAccessibleDescription('Decline reason is required.');
    expect(toastError).not.toHaveBeenCalled();
    expect(useStore.getState().prismIdeas[0]?.status).toBe('under-review');
  });
});

describe('IdeaReviewDialog decline (C-09)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetDALForTests();
    setDAL(localStorageDAL);
    useStore.setState({ prismProjects: [], prismIdeas: [IDEA] });
  });

  afterEach(() => resetDALForTests());

  it("keeps the reviewer's edits with the decline", async () => {
    const user = userEvent.setup();
    render(<IdeaReviewDialog idea={IDEA} open onOpenChange={() => {}} />);

    await user.clear(screen.getByRole('textbox', { name: 'Title' }));
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'Bio-based plasticizer v2');
    await user.type(screen.getByRole('textbox', { name: 'Reviewer Notes' }), 'Too costly');
    await user.type(screen.getByRole('textbox', { name: 'Reviewer Name' }), 'Dana');
    await user.click(screen.getByRole('button', { name: 'Decline' }));
    await user.type(screen.getByRole('textbox', { name: /Reason for declining/ }), 'Not a fit');
    await user.click(screen.getByRole('button', { name: 'Confirm Decline' }));

    expect(useStore.getState().prismIdeas[0]).toMatchObject({
      status: 'declined',
      title: 'Bio-based plasticizer v2',
      reviewNotes: 'Too costly',
      reviewedBy: 'Dana',
      declineReason: 'Not a fit',
    });
  });

  it('starts a second decline from the reason a reopened idea kept', async () => {
    const user = userEvent.setup();
    render(<IdeaReviewDialog idea={{ ...IDEA, status: 'submitted', declineReason: 'Not a fit' }} open onOpenChange={() => {}} />);

    await user.click(screen.getByRole('button', { name: 'Decline' }));

    expect(screen.getByRole('textbox', { name: /Reason for declining/ })).toHaveValue('Not a fit');
  });
});
