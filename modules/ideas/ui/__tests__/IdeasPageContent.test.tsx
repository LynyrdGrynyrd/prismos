import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';

const { push, toastSuccess, updatePrismIdea, addPrismProject } = vi.hoisted(() => ({
  push: vi.fn(),
  toastSuccess: vi.fn(),
  updatePrismIdea: vi.fn(async () => true),
  addPrismProject: vi.fn(),
}));

const prismIdeas: IdeaModel[] = [
  {
    id: 'idea-submitted',
    title: 'Submitted idea',
    description: 'Freshly submitted idea',
    submittedBy: 'Alice',
    submittedAt: '2026-04-01T00:00:00.000Z',
    status: 'submitted',
    createdAt: '2026-04-01T00:00:00.000Z',
    updatedAt: '2026-04-01T00:00:00.000Z',
  },
  {
    id: 'idea-review',
    title: 'Review idea',
    description: 'Idea under review',
    submittedBy: 'Bob',
    submittedAt: '2026-04-02T00:00:00.000Z',
    status: 'under-review',
    createdAt: '2026-04-02T00:00:00.000Z',
    updatedAt: '2026-04-02T00:00:00.000Z',
  },
  {
    id: 'idea-declined',
    title: 'Declined idea',
    description: 'Idea that was declined',
    submittedBy: 'Carol',
    submittedAt: '2026-04-03T00:00:00.000Z',
    status: 'declined',
    createdAt: '2026-04-03T00:00:00.000Z',
    updatedAt: '2026-04-03T00:00:00.000Z',
  },
];

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
}));

vi.mock('sonner', () => ({
  toast: { success: toastSuccess },
}));

vi.mock('@/composition/store', () => ({
  useStore: (selector: (state: Record<string, unknown>) => unknown) =>
    selector({
      prismIdeas,
      prismPortfolio: { id: 'portfolio-1' },
      viewerRole: null,
      updatePrismIdea,
      addPrismProject,
    }),
}));

vi.mock('../SubmitIdeaModal', () => ({
  SubmitIdeaModal: ({ open }: { open: boolean }) => (open ? <div>submit-modal-open</div> : null),
}));

vi.mock('../IdeaReviewDialog', () => ({
  IdeaReviewDialog: ({
    idea,
    open,
  }: {
    idea: IdeaModel;
    open: boolean;
  }) => (open ? <div>review-dialog:{idea.title}</div> : null),
}));

import { IdeasPageContent } from '../IdeasPageContent';

describe('IdeasPageContent', () => {
  beforeEach(() => {
    push.mockReset();
    toastSuccess.mockReset();
    updatePrismIdea.mockReset();
    addPrismProject.mockReset();
  });

  it('filters ideas by status tab and reopens declined ideas', async () => {
    const user = userEvent.setup();
    render(<IdeasPageContent ideasUnreadable={false} />);

    await user.click(screen.getByRole('button', { name: /declined 1/i }));

    expect(screen.getByText('Declined idea')).toBeInTheDocument();
    expect(screen.queryByText('Submitted idea')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /reopen/i }));

    expect(updatePrismIdea).toHaveBeenCalledWith('idea-declined', { status: 'submitted' });
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Idea reopened'));
  });

  it('filters with toggle buttons in a named group, not tabs without a panel (C-07)', async () => {
    const user = userEvent.setup();
    render(<IdeasPageContent ideasUnreadable={false} />);

    const group = screen.getByRole('group', { name: 'Filter ideas by status' });
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(within(group).getByRole('button', { name: /^All 3/ })).toHaveAttribute('aria-pressed', 'true');

    await user.click(within(group).getByRole('button', { name: /^Declined 1/ }));

    expect(within(group).getByRole('button', { name: /^Declined 1/ })).toHaveAttribute('aria-pressed', 'true');
    expect(within(group).getByRole('button', { name: /^All 3/ })).toHaveAttribute('aria-pressed', 'false');
  });

  it('opens the review dialog from submitted and under-review actions', async () => {
    const user = userEvent.setup();
    render(<IdeasPageContent ideasUnreadable={false} />);

    await user.click(screen.getByRole('button', { name: 'Start Review' }));
    expect(screen.getByText('review-dialog:Submitted idea')).toBeInTheDocument();
  });

  it('opens the submit modal from the page header action', async () => {
    const user = userEvent.setup();
    render(<IdeasPageContent ideasUnreadable={false} />);

    await user.click(screen.getByRole('button', { name: /submit idea/i }));

    expect(screen.getByText('submit-modal-open')).toBeInTheDocument();
  });
});
