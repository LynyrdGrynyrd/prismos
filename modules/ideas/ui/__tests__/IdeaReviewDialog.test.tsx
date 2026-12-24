import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { localStorageDAL } from '@/composition/data/dal-client';
import { seedStore } from '@/composition/testing/seed-store';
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
    seedStore({ prismProjects: [], prismIdeas: [IDEA] });
    toastError.mockClear();
  });

  afterEach(() => resetDALForTests());

  it('creates one project when Promote is clicked twice', async () => {
    const user = userEvent.setup();
    render(<IdeaReviewDialog idea={IDEA} open onOpenChange={() => {}} onCloseAutoFocus={() => {}} />);

    const promote = screen.getByRole('button', { name: 'Promote to Project' });
    await user.click(promote);
    await user.click(promote);

    const { prismProjects, prismIdeas } = useStore.getState();
    expect(prismProjects).toHaveLength(1);
    expect(prismIdeas[0]?.promotedToProjectId).toBe(prismProjects[0]?.id);
    expect(toastError).toHaveBeenCalledWith('This idea is already a project');
  });

  // Owner, 2026-12-15: the Settings discount rate was ignored; every new project got 5%.
  it("gives the promoted project the portfolio's default discount rate", async () => {
    const settings = useStore.getState().portfolioSettings;
    useStore.setState({ portfolioSettings: { ...settings, defaultDiscountRate: 0.08 } });
    onTestFinished(() => useStore.setState({ portfolioSettings: settings }));
    const user = userEvent.setup();
    render(<IdeaReviewDialog idea={IDEA} open onOpenChange={() => {}} onCloseAutoFocus={() => {}} />);

    await user.click(screen.getByRole('button', { name: 'Promote to Project' }));

    expect(useStore.getState().prismProjects[0]?.financials.discountRate).toBe(0.08);
  });
});

describe('IdeaReviewDialog errors (C-06)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetDALForTests();
    setDAL(localStorageDAL);
    seedStore({ prismProjects: [], prismIdeas: [IDEA] });
    toastError.mockClear();
  });

  afterEach(() => resetDALForTests());

  it('shows an empty title under the field, focuses it and promotes nothing', async () => {
    const user = userEvent.setup();
    render(<IdeaReviewDialog idea={IDEA} open onOpenChange={() => {}} onCloseAutoFocus={() => {}} />);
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
    render(<IdeaReviewDialog idea={IDEA} open onOpenChange={() => {}} onCloseAutoFocus={() => {}} />);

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
    seedStore({ prismProjects: [], prismIdeas: [IDEA] });
  });

  afterEach(() => resetDALForTests());

  it("keeps the reviewer's edits with the decline", async () => {
    const user = userEvent.setup();
    render(<IdeaReviewDialog idea={IDEA} open onOpenChange={() => {}} onCloseAutoFocus={() => {}} />);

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
    render(<IdeaReviewDialog idea={{ ...IDEA, status: 'submitted', declineReason: 'Not a fit' }} open onOpenChange={() => {}} onCloseAutoFocus={() => {}} />);

    await user.click(screen.getByRole('button', { name: 'Decline' }));

    expect(screen.getByRole('textbox', { name: /Reason for declining/ })).toHaveValue('Not a fit');
  });
});

describe('IdeaReviewDialog score (C-10)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetDALForTests();
    setDAL(localStorageDAL);
  });

  afterEach(() => resetDALForTests());

  it('shows an older decimal score as the nearest whole score, and saves what it shows', async () => {
    const idea = { ...IDEA, score: 7.2 };
    seedStore({ prismProjects: [], prismIdeas: [idea] });
    const user = userEvent.setup();
    render(<IdeaReviewDialog idea={idea} open onOpenChange={() => {}} onCloseAutoFocus={() => {}} />);

    const group = screen.getByRole('toolbar', { name: 'Score (0–10)' });
    expect(within(group).getByRole('button', { name: 'Score 7 of 10' })).toHaveAttribute('aria-pressed', 'true');
    // One Tab stop for the group, the shared ScoreButtonGroup.
    expect(within(group).getAllByRole('button').filter((button) => button.tabIndex === 0)).toHaveLength(1);
    expect(screen.queryByText('Score recommended before promoting')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save Draft' }));
    expect(useStore.getState().prismIdeas[0]?.score).toBe(7);
  });

  it('clears the score when the pressed one is pressed again', async () => {
    const idea = { ...IDEA, score: 4 };
    seedStore({ prismProjects: [], prismIdeas: [idea] });
    const user = userEvent.setup();
    render(<IdeaReviewDialog idea={idea} open onOpenChange={() => {}} onCloseAutoFocus={() => {}} />);

    await user.click(screen.getByRole('button', { name: 'Score 4 of 10' }));

    expect(screen.getByRole('button', { name: 'Score 4 of 10' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('Score recommended before promoting')).toBeInTheDocument();
  });
});

describe('IdeaReviewDialog in the dark theme (C-11)', () => {
  // The warning token holds a dark value proven AA on the card (app/__tests__/state-tone-contrast.test.ts).
  it('gives the unscored hint a text color that passes on the dark dialog', () => {
    seedStore({ prismProjects: [], prismIdeas: [IDEA] });
    render(<IdeaReviewDialog idea={IDEA} open onOpenChange={() => {}} onCloseAutoFocus={() => {}} />);
    expect(screen.getByText('Score recommended before promoting')).toHaveClass('text-warning');
  });
});
