import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { localStorageDAL } from '@/composition/data/dal-client';
import { seedStore } from '@/composition/testing/seed-store';
import { useStore } from '@/composition/store';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import { REVIEWER_NAME_KEY } from '@/platform/storage/client-storage';
import { IdeaReviewDialog } from '../IdeaReviewDialog';

const { router, toastError, toastSuccess } = vi.hoisted(() => ({ router: { push: vi.fn() }, toastError: vi.fn(), toastSuccess: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('sonner', () => ({ toast: { success: toastSuccess, error: toastError } }));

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

  // Two directors promoted one idea: two projects, and each was told it worked.
  it('makes no project of an idea someone else has just promoted', async () => {
    const theirs = { ...IDEA, status: 'promoted', promotedToProjectId: 'theirs', updatedAt: '2026-12-02T00:00:00.000Z' };
    window.localStorage.setItem('prismos-prism-ideas', JSON.stringify([IDEA]));
    await useStore.getState().loadPrismData();
    window.localStorage.setItem('prismos-prism-ideas', JSON.stringify([theirs]));
    const create = vi.spyOn(localStorageDAL.projects, 'create');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    onTestFinished(() => void vi.restoreAllMocks());
    const onOpenChange = vi.fn();
    render(<IdeaReviewDialog idea={IDEA} open onOpenChange={onOpenChange} onCloseAutoFocus={() => {}} />);

    await userEvent.click(screen.getByRole('button', { name: 'Promote to Project' }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Someone else changed “Bio-based plasticizer”, so your change was not saved. Their version is shown.'));
    expect(create).not.toHaveBeenCalled();
    expect(useStore.getState().prismIdeas).toEqual([theirs]);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('leaves the idea open when its project cannot be stored', async () => {
    const create = vi.spyOn(localStorageDAL.projects, 'create').mockRejectedValue(new Error('500'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    onTestFinished(() => create.mockRestore());
    render(<IdeaReviewDialog idea={IDEA} open onOpenChange={() => {}} onCloseAutoFocus={() => {}} />);

    await userEvent.click(screen.getByRole('button', { name: 'Promote to Project' }));

    await waitFor(() => expect(toastError).toHaveBeenCalledOnce());
    await waitFor(() => expect(useStore.getState().prismIdeas[0]).toMatchObject({ status: IDEA.status }));
    expect(useStore.getState().prismIdeas[0]).not.toHaveProperty('promotedToProjectId');
    expect(useStore.getState().prismProjects).toEqual([]);
  });

  it('names the reviewer it knows, offers Open and Undo, and Undo puts the idea back as it was', async () => {
    window.localStorage.setItem(REVIEWER_NAME_KEY, 'Rosa Reviewer');
    const user = userEvent.setup();
    render(<IdeaReviewDialog idea={IDEA} open onOpenChange={() => {}} onCloseAutoFocus={() => {}} />);
    await user.click(screen.getByRole('button', { name: 'Promote to Project' }));

    const { prismProjects, prismIdeas } = useStore.getState();
    const [project] = prismProjects;
    expect(prismIdeas[0]).toMatchObject({ status: 'promoted', reviewedBy: 'Rosa Reviewer', promotedToProjectId: project!.id });
    expect(project).toMatchObject({ sponsor: '', lead: IDEA.submittedBy });

    const [, { action, cancel }] = toastSuccess.mock.calls.at(-1)! as [string, Record<'action' | 'cancel', { label: string; onClick: () => void }>];
    expect([action.label, cancel.label]).toEqual(['Open', 'Undo']);
    action.onClick();
    expect(router.push).toHaveBeenCalledWith(`/pipeline/${project!.id}`);
    act(() => cancel.onClick());
    await waitFor(() => expect(useStore.getState().prismIdeas[0]?.status).toBe(IDEA.status));
    expect(useStore.getState().prismProjects).toEqual([]);
    const { updatedAt: _updatedAt, ...restored } = useStore.getState().prismIdeas[0]!;
    const { updatedAt: _was, ...before } = IDEA;
    expect(restored).toEqual(before);
  });

  it('takes nothing back once someone has changed the idea since, and says why', async () => {
    const user = userEvent.setup();
    render(<IdeaReviewDialog idea={IDEA} open onOpenChange={() => {}} onCloseAutoFocus={() => {}} />);
    await user.click(screen.getByRole('button', { name: 'Promote to Project' }));
    useStore.setState((s) => ({ prismIdeas: s.prismIdeas.map((idea) => ({ ...idea, title: 'Theirs', updatedAt: '2099-01-01T00:00:00.000Z' })) }));

    const [, { cancel }] = toastSuccess.mock.calls.at(-1)! as [string, { cancel: { onClick: () => void } }];
    act(() => cancel.onClick());
    expect(useStore.getState().prismProjects).toHaveLength(1);
    expect(useStore.getState().prismIdeas[0]).toMatchObject({ title: 'Theirs', status: 'promoted' });
    expect(toastError).toHaveBeenCalledWith('Nothing was undone: the idea has changed since.');
  });

  it('keeps a promoted project someone has worked on since, and says why', async () => {
    const user = userEvent.setup();
    render(<IdeaReviewDialog idea={IDEA} open onOpenChange={() => {}} onCloseAutoFocus={() => {}} />);
    await user.click(screen.getByRole('button', { name: 'Promote to Project' }));
    const { id, updatedAt } = useStore.getState().prismProjects[0]!;
    vi.spyOn(Date.prototype, 'toISOString').mockReturnValueOnce(new Date(Date.parse(updatedAt) + 60_000).toISOString());
    useStore.getState().updatePrismProject(id, { sponsor: 'VP Films' });

    const [, { cancel }] = toastSuccess.mock.calls.at(-1)! as [string, { cancel: { onClick: () => void } }];
    act(() => cancel.onClick());
    expect(useStore.getState().prismProjects).toHaveLength(1);
    expect(useStore.getState().prismIdeas[0]?.status).toBe('promoted');
    expect(toastError).toHaveBeenCalledWith('The project has changed since. Delete it on its own page.');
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

describe('IdeaReviewDialog errors', () => {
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

describe('IdeaReviewDialog decline', () => {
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

describe('IdeaReviewDialog score', () => {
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

describe('IdeaReviewDialog in the dark theme', () => {
  // The warning token holds a dark value proven AA on the card (app/__tests__/state-tone-contrast.test.ts).
  it('gives the unscored hint a text color that passes on the dark dialog', () => {
    seedStore({ prismProjects: [], prismIdeas: [IDEA] });
    render(<IdeaReviewDialog idea={IDEA} open onOpenChange={() => {}} onCloseAutoFocus={() => {}} />);
    expect(screen.getByText('Score recommended before promoting')).toHaveClass('text-warning');
  });
});
