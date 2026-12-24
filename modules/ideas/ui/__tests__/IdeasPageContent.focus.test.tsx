import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localStorageDAL } from '@/composition/data/dal-client';
import { seedStore } from '@/composition/testing/seed-store';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import { IdeasPageContent } from '../IdeasPageContent';
import { ideaCardId } from '../PrismIdeaCard';

const { toastSuccess } = vi.hoisted(() => ({ toastSuccess: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('sonner', () => ({ toast: { success: toastSuccess, error: vi.fn() } }));

const STAMP = '2026-12-01T00:00:00.000Z';
const SUBMITTED: IdeaModel = {
  id: 'idea-submitted',
  title: 'Bio-based plasticizer',
  description: 'Replace phthalates in flexible PVC.',
  submittedBy: 'Alice',
  submittedAt: STAMP,
  status: 'submitted',
  createdAt: STAMP,
  updatedAt: STAMP,
};
const DECLINED: IdeaModel = { ...SUBMITTED, id: 'idea-declined', title: 'Lead-free stabilizer', status: 'declined', declineReason: 'Not a fit' };

function card(idea: IdeaModel): HTMLElement {
  const element = document.getElementById(ideaCardId(idea.id));
  if (!element) throw new Error(`no card for ${idea.id}`);
  return element;
}

function renderPage() {
  render(
    <>
      <h1>Ideas Pipeline</h1>
      <IdeasPageContent ideasUnreadable={false} />
    </>,
  );
}

/** Focus never falls to <body> after an Ideas dialog closes or an action replaces its button (C-04). */
describe('IdeasPageContent focus', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetDALForTests();
    setDAL(localStorageDAL);
    seedStore({ prismProjects: [], prismIdeas: [SUBMITTED, DECLINED], prismPortfolio: null });
    toastSuccess.mockClear();
  });

  afterEach(() => resetDALForTests());

  it('Escape on Submit an Idea hands focus back to Submit Idea', async () => {
    const user = userEvent.setup();
    renderPage();
    const opener = screen.getByRole('button', { name: 'Submit Idea' });

    await user.click(opener);
    await screen.findByRole('dialog', { name: 'Submit an Idea' });
    await user.keyboard('{Escape}');

    await waitFor(() => expect(opener).toHaveFocus());
  });

  it('a submitted idea is confirmed, and focus goes back to Submit Idea', async () => {
    const user = userEvent.setup();
    renderPage();
    const opener = screen.getByRole('button', { name: 'Submit Idea' });

    await user.click(opener);
    const dialog = await screen.findByRole('dialog', { name: 'Submit an Idea' });
    await user.type(within(dialog).getByLabelText(/^Title/), 'Recycled filler');
    await user.type(within(dialog).getByLabelText(/^Description/), 'Use post-industrial scrap.');
    await user.type(within(dialog).getByLabelText(/^Submitted By/), 'Dana');
    await user.click(within(dialog).getByRole('button', { name: 'Submit Idea' }));

    expect(toastSuccess).toHaveBeenCalledWith('Idea submitted');
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it('Escape on Review Idea hands focus back to Start Review', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(within(card(SUBMITTED)).getByRole('button', { name: 'Start Review' }));
    await screen.findByRole('dialog', { name: 'Review Idea' });
    await user.keyboard('{Escape}');

    await waitFor(() => expect(within(card(SUBMITTED)).getByRole('button', { name: 'Start Review' })).toHaveFocus());
  });

  it('Save Draft focuses the Continue Review button that replaced Start Review', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(within(card(SUBMITTED)).getByRole('button', { name: 'Start Review' }));
    await user.click(within(await screen.findByRole('dialog', { name: 'Review Idea' })).getByRole('button', { name: 'Save Draft' }));

    await waitFor(() => expect(within(card(SUBMITTED)).getByRole('button', { name: 'Continue Review' })).toHaveFocus());
  });

  it('Decline focuses the reason, and Cancel hands focus back to Decline', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(within(card(SUBMITTED)).getByRole('button', { name: 'Start Review' }));
    const dialog = await screen.findByRole('dialog', { name: 'Review Idea' });
    await user.click(within(dialog).getByRole('button', { name: 'Decline' }));

    expect(within(dialog).getByLabelText(/Reason for declining/)).toHaveFocus();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(within(dialog).getByRole('button', { name: 'Decline' })).toHaveFocus();
  });

  it('Reopen focuses the Start Review button that replaced it', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(within(card(DECLINED)).getByRole('button', { name: 'Reopen' }));

    expect(within(card(DECLINED)).getByRole('button', { name: 'Start Review' })).toHaveFocus();
  });

  it('a review that moves the card out of the filtered list hands focus to the page heading', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: /^Submitted 1/ }));
    await user.click(within(card(SUBMITTED)).getByRole('button', { name: 'Start Review' }));
    await user.click(within(await screen.findByRole('dialog', { name: 'Review Idea' })).getByRole('button', { name: 'Save Draft' }));

    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus());
  });
});
