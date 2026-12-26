import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import type { DataAccessLayer } from '@/composition/data/dal';
import { localStorageDAL, resetStorageFailuresForTests, watchSharedData } from '@/composition/data/dal-client';
import { DalHttpError } from '@/composition/data/dal-http-error';
import { replaceAll } from '@/composition/data/replace-all';
import { storeSnapshot } from '@/composition/data/store-snapshot';
import { DEMO_PORTFOLIO } from '@/composition/demo/demo-portfolio';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { reloadSharedData } from '@/composition/store/reload-shared-data';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import { resetPrismProjectWriteQueueForTests } from '@/modules/projects/state';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams() }));

import { ProjectDetailView } from '../ProjectDetailView';

const KEY = 'prismos-prism-projects';
const PROJECT = makeProject({ id: 'p1', name: 'Trial film', sponsor: 'CTO', lead: 'Pat', updatedAt: '2026-12-01T00:00:00.000Z' });
const NOTES = 'Six customers, visited in person. '.repeat(20).trim();

const stored = (): PrismProject => JSON.parse(window.localStorage.getItem(KEY)!)[0];
/** Another tab's save, or a colleague's: this page has not heard of it. */
const savedElsewhere = (change: Partial<PrismProject>) =>
  window.localStorage.setItem(KEY, JSON.stringify([{ ...stored(), ...change, updatedAt: '2026-12-02T00:00:00.000Z' }]));
const refuseSaves = (error: unknown) => {
  const update = vi.fn().mockRejectedValue(error);
  setDAL({ ...localStorageDAL, projects: { ...localStorageDAL.projects, update } } satisfies DataAccessLayer);
};

const evidence = () => screen.getByLabelText('What customers said or did, with who and when');
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save' }));
async function openForm() {
  const view = render(<ProjectDetailView projectId="p1" />);
  await userEvent.click(screen.getByRole('button', { name: 'Edit project' }));
  return view;
}
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });

beforeEach(async () => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  window.localStorage.clear();
  resetStorageFailuresForTests();
  resetPrismProjectWriteQueueForTests();
  window.localStorage.setItem(KEY, JSON.stringify([PROJECT]));
  setDAL(localStorageDAL);
  await reloadSharedData();
});
afterEach(() => {
  resetPrismProjectWriteQueueForTests();
  resetDALForTests();
  vi.restoreAllMocks();
});

// The form closed before its save, so a refused one took everything typed with it.
describe('a project edit whose save is refused', () => {
  it.each([
    ['the server fails', new DalHttpError('DAL API error 500', 500), '“Trial film” could not be saved.'],
    ['the network is down', new TypeError('Failed to fetch'), '“Trial film” could not be saved.'],
    ['the role is gone', new DalHttpError('DAL API error 403', 403), 'Your role cannot change “Trial film”.'],
  ])('keeps the text and says why when %s, and saves it once it can', async (_when, error, reason) => {
    const { container } = await openForm();
    type(evidence(), NOTES);
    refuseSaves(error);
    await save();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(reason);
    expect(alert).toHaveFocus();
    expect(evidence()).toHaveValue(NOTES);
    expect(toast.error).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
    expect(await axe(container)).toHaveNoViolations();

    setDAL(localStorageDAL);
    await save();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument());
    expect(stored().vocEvidenceNotes).toBe(NOTES);
    expect(toast.success).toHaveBeenCalledExactlyOnceWith('Project updated');
  });

  it('never says it is saved once the browser has lost its data, and saves it when the page is saved again', async () => {
    await replaceAll({ projects: [PROJECT], ideas: [], portfolio: DEMO_PORTFOLIO, gateReviews: [], postLaunchReviews: [], scenarios: [] });
    await reloadSharedData();
    const stop = watchSharedData(() => {});
    onTestFinished(stop);
    await openForm();
    type(evidence(), NOTES);
    window.localStorage.clear();

    for (let i = 0; i < 2; i++) {
      await save();
      expect(await screen.findByRole('alert')).toHaveTextContent('“Trial film” was not saved: this browser\'s saved data was cleared.');
    }
    expect(evidence()).toHaveValue(NOTES);
    expect(toast.success).not.toHaveBeenCalled();

    await act(async () => {
      await replaceAll(storeSnapshot());
      await reloadSharedData();
    });
    await save();
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Project updated'));
    expect(stored().vocEvidenceNotes).toBe(NOTES);
  });

  it('offers to sign in again in another tab, so the text stays here', async () => {
    await openForm();
    type(evidence(), NOTES);
    refuseSaves(new DalHttpError('DAL API error 401', 401));
    await save();

    expect(await screen.findByRole('alert')).toHaveTextContent('You were signed out, so “Trial film” was not saved.');
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('target', '_blank');
    expect(evidence()).toHaveValue(NOTES);
  });

  it('waits for the one save after a second click on Save', async () => {
    let answer = () => {};
    const update = vi.fn(() => new Promise<void>((resolve) => { answer = resolve; }));
    await openForm();
    type(evidence(), NOTES);
    setDAL({ ...localStorageDAL, projects: { ...localStorageDAL.projects, update } });
    await save();
    await save();
    expect(evidence()).toHaveValue(NOTES);
    expect(toast.success).not.toHaveBeenCalled();

    await act(async () => answer());
    await waitFor(() => expect(toast.success).toHaveBeenCalledExactlyOnceWith('Project updated'));
    expect(update).toHaveBeenCalledOnce();
  });

  it('keeps what is typed while the save is on its way, and stays open for it', async () => {
    let answer = () => {};
    const update = vi.fn(() => new Promise<void>((resolve) => { answer = resolve; }));
    await openForm();
    type(evidence(), 'First');
    setDAL({ ...localStorageDAL, projects: { ...localStorageDAL.projects, update } });
    await save();
    type(evidence(), 'First, and more');
    await act(async () => answer());

    expect(toast.success).toHaveBeenCalledWith('Project updated');
    expect(evidence()).toHaveValue('First, and more');
    await save();
    await act(async () => answer());
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument());
    expect(update).toHaveBeenLastCalledWith('p1', expect.objectContaining({ vocEvidenceNotes: 'First, and more' }));
  });
});

describe('a project someone else changed while the form was open', () => {
  it('another field: both changes are kept, without a question', async () => {
    await openForm();
    type(evidence(), NOTES);
    savedElsewhere({ lead: 'Ann' });
    await save();

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Project updated'));
    expect(stored()).toMatchObject({ lead: 'Ann', vocEvidenceNotes: NOTES });
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('the same field: shows theirs, keeps mine in the form, and saves mine when asked again', async () => {
    const { container } = await openForm();
    type(screen.getByLabelText('Lead'), 'Mine');
    savedElsewhere({ lead: 'Theirs', sponsor: 'New CTO' });
    await save();

    const theirs = within(await screen.findByRole('alert'));
    expect(theirs.getByText(/^Not saved: someone else changed the same fields/)).toBeInTheDocument();
    expect(theirs.getAllByRole('term').map((term) => `${term.textContent}: ${term.nextElementSibling?.textContent}`)).toEqual(['Lead: Theirs']);
    expect(screen.getByLabelText('Lead')).toHaveValue('Mine');
    // Only they changed the sponsor, so the form shows theirs.
    expect(screen.getByLabelText('Sponsor')).toHaveValue('New CTO');
    expect(stored().lead).toBe('Theirs');
    expect(await axe(container)).toHaveNoViolations();

    await save();
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Project updated'));
    expect(stored()).toMatchObject({ lead: 'Mine', sponsor: 'New CTO' });
  });

  it.each<[string, Partial<PrismProject>]>([
    ['no reason yet', {}],
    ['a reason', { killReason: 'market' }],
  ])('brought back while I say why it was killed, with %s: says so, and keeps the rest of mine', async (_had, reason) => {
    window.localStorage.setItem(KEY, JSON.stringify([{ ...PROJECT, status: 'killed', killedAt: PROJECT.updatedAt, ...reason }]));
    await reloadSharedData();
    await openForm();
    await userEvent.click(screen.getByRole('radio', { name: 'Licensed out' }));
    type(screen.getByLabelText('Lead'), 'Mine');
    const { killReason: _reason, killedAt: _killedAt, ...active } = stored();
    window.localStorage.setItem(KEY, JSON.stringify([{ ...active, status: 'active', updatedAt: '2026-12-02T00:00:00.000Z' }]));
    await save();

    expect(await screen.findByRole('alert')).toHaveTextContent(/^Not saved: someone else brought this project back[^]*Status/);
    expect(toast.success).not.toHaveBeenCalled();
    await save();
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Project updated'));
    expect(stored()).toMatchObject({ status: 'active', lead: 'Mine' });
    expect(stored()).not.toHaveProperty('killReason');
  });

  it.each([
    ['team member', 'teamMembers', /^Add Member$/, { id: 'z', name: 'From the other tab', role: '', allocationPercent: 0 }],
    ['stakeholder', 'stakeholders', /^Add Stakeholder$/, { id: 'z', name: 'From the other tab', role: '', influence: 'low' }],
  ] as const)('a %s added in each tab: both are there', async (kind, list, add, row) => {
    await openForm();
    await userEvent.click(screen.getByRole('button', { name: add }));
    type(screen.getByLabelText(new RegExp(`^${kind} 1 name$`, 'i')), 'From this tab');
    // The other tab's save reaches this page's store, as the browser tells it of one.
    savedElsewhere({ [list]: [row] });
    await act(() => reloadSharedData(['projects']));
    await save();

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Project updated'));
    expect(stored()[list].map(({ name }) => name)).toEqual(['From the other tab', 'From this tab']);
  });
});
