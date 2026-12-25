import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';

import { localStorageDAL, resetStorageFailuresForTests } from '@/composition/data/dal-client';
import { deletePreviousData, getPreviousDataInfo } from '@/composition/data/previous-data';
import { replaceAll } from '@/composition/data/replace-all';
import { demoSnapshot, emptySnapshot } from '@/composition/data/replace-all-snapshot';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { useStore } from '@/composition/store';
import { setDAL } from '@/composition/store/dal-provider';
import { reloadSharedData } from '@/composition/store/reload-shared-data';
import { exportProjectsToCsv } from '@/modules/projects/model/project-csv';
import { PREVIOUS_DATA_KEY, SHARED_DATA_KEYS, STORAGE_KEYS } from '@/platform/storage/client-storage';
import { DataManagementTab } from '../DataManagementTab';

const [materials] = DEMO_SETS;
const HFFR = 'proj-hffr-pa6';
const project = (id: string) => useStore.getState().prismProjects.find((other) => other.id === id);
const stored = () => Object.fromEntries(SHARED_DATA_KEYS.map((key) => [key, window.localStorage.getItem(key)]));
const exported = () => exportProjectsToCsv(useStore.getState().prismProjects);
const COST = ',1400000,';
const EDITED = () => `${exported().replace(COST, ',1500000,')}\nGamma,A new one,development`;
const fileOf = (text: string) => new File([text], 'projects.csv', { type: 'text/csv' });

/** What another tab or a colleague stores meanwhile, unseen by this page. */
function savedElsewhere(id: string, change: object): void {
  const projects = JSON.parse(window.localStorage.getItem(STORAGE_KEYS.projects)!) as { id: string }[];
  window.localStorage.setItem(STORAGE_KEYS.projects, JSON.stringify(projects.map((other) => (other.id === id ? { ...other, ...change, updatedAt: '2030-01-01T00:00:00.000Z' } : other))));
}

async function choose(text: string) {
  const user = userEvent.setup();
  render(<DataManagementTab />);
  await user.upload(screen.getByTestId('update-csv-file-input'), fileOf(text));
  return { user, dialog: await screen.findByRole('alertdialog') };
}
const confirm = (dialog: HTMLElement) => within(dialog).getByRole('button', { name: 'Add and update' });
/** The Undo of the last success toast. */
const undo = (success: { mock: { calls: unknown[][] } }) =>
  act(async () => (success.mock.calls.at(-1)![1] as { action: { onClick: () => void } }).action.onClick());

describe('Add and Update from CSV', () => {
  const success = vi.spyOn(toast, 'success');
  const error = vi.spyOn(toast, 'error');

  beforeEach(async () => {
    vi.clearAllMocks();
    window.localStorage.clear();
    resetStorageFailuresForTests();
    deletePreviousData();
    setDAL(localStorageDAL);
    await replaceAll(demoSnapshot(materials));
    await reloadSharedData();
  });

  it('lists each old value beside the new one and what a new project holds, and stores nothing on Cancel', async () => {
    const before = stored();
    const { user, dialog } = await choose(EDITED());

    expect(within(dialog).getByRole('heading', { name: 'Add and update from projects.csv?' })).toBeInTheDocument();
    expect(dialog).toHaveAccessibleDescription('1 project to update, 1 to add, 10 unchanged');
    expect(within(dialog).getByRole('row', { name: 'development_cost $1,400,000 $1,500,000' })).toBeInTheDocument();
    expect(within(dialog).getByRole('rowheader', { name: 'New project: Gamma' })).toBeInTheDocument();
    expect(within(dialog).getByText(/stage: development; gate_number: 3; status: active/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    expect((await axe(dialog)).violations).toEqual([]);

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(stored()).toEqual(before);
  });

  it('stores exactly the list in one write, and Undo puts it back to the letter', async () => {
    const before = stored();
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    onTestFinished(() => setItem.mockRestore());
    const { user, dialog } = await choose(EDITED());
    setItem.mockClear();
    await user.click(confirm(dialog));

    await waitFor(() => expect(success).toHaveBeenCalledWith('projects.csv: 1 project updated, 1 added', expect.anything()));
    expect(setItem.mock.calls.filter(([key]) => key === STORAGE_KEYS.projects)).toHaveLength(1);
    expect(project(HFFR)?.financials.devCost).toBe(1_500_000);
    expect(project(HFFR)?.financials.cashFlows).toHaveLength(6);
    expect(useStore.getState().prismProjects.at(-1)?.name).toBe('Gamma');
    expect({ ...stored(), [STORAGE_KEYS.projects]: '' }).toEqual({ ...before, [STORAGE_KEYS.projects]: '' });

    await undo(success);
    await waitFor(() => expect(success).toHaveBeenLastCalledWith('The projects are as before projects.csv'));
    const [now, then] = [stored(), before].map((keys) => JSON.parse(keys[STORAGE_KEYS.projects]!) as { id: string; updatedAt: string }[]);
    expect(now!.map(({ id, updatedAt }) => [id, updatedAt])).toEqual(then!.map(({ id, updatedAt }) => [id, updatedAt]));
  });

  it('stores nothing when one of its projects was saved elsewhere while the list was open, and shows that copy', async () => {
    const { user, dialog } = await choose(EDITED());
    savedElsewhere(HFFR, { sponsor: 'A colleague' });
    const before = stored();
    await user.click(confirm(dialog));

    await waitFor(() => expect(error).toHaveBeenCalledWith('projects.csv was not imported. One of its projects has changed since the list was made. Choose the file again.'));
    expect(stored()).toEqual(before);
    expect(project(HFFR)?.sponsor).toBe('A colleague');
  });

  it('keeps what someone saved elsewhere in a project the list does not change', async () => {
    const { user, dialog } = await choose(EDITED());
    savedElsewhere('proj-bio-tpe', { sponsor: 'A colleague' });
    await user.click(confirm(dialog));

    await waitFor(() => expect(success).toHaveBeenCalled());
    expect(project('proj-bio-tpe')?.sponsor).toBe('A colleague');
    expect(project(HFFR)?.financials.devCost).toBe(1_500_000);
  });

  it('an Undo is refused once one of its projects has changed, or a project to remove has a scorecard', async () => {
    const { user, dialog } = await choose(EDITED());
    await user.click(confirm(dialog));
    await waitFor(() => expect(success).toHaveBeenCalled());
    const gamma = useStore.getState().prismProjects.at(-1)!;
    await localStorageDAL.scorecards.create({ id: 's', projectId: gamma.id, kind: 'vbs-2023', gateNumber: 3, raters: [], createdAt: gamma.createdAt, updatedAt: gamma.updatedAt });
    const before = stored();

    await undo(success);
    await waitFor(() => expect(error).toHaveBeenCalledWith('Nothing was undone. One of the projects has records of its own now.'));
    expect(stored()).toEqual(before);
  });

  it('is put back from Settings too, once, and leaves what was edited since in other projects', async () => {
    render(<h1 tabIndex={-1}>Settings</h1>);
    const { user, dialog } = await choose(EDITED());
    await user.click(confirm(dialog));
    const card = await screen.findByText(/^2 projects, changed by projects\.csv on /);
    expect(card).toBeInTheDocument();
    act(() => useStore.getState().updatePrismProject('proj-bio-tpe', { sponsor: 'Edited later' }));

    await user.click(screen.getByRole('button', { name: 'Put Back' }));
    const question = await screen.findByRole('alertdialog', { name: 'Put back the projects from before projects.csv?' });
    expect(question).toHaveAccessibleDescription('1 project to put back, 1 to remove');
    expect(project(HFFR)?.financials.devCost).toBe(1_500_000);
    await user.click(within(question).getByRole('button', { name: 'Put it back' }));
    await waitFor(() => expect(project(HFFR)?.financials.devCost).toBe(1_400_000));
    expect(project('proj-bio-tpe')?.sponsor).toBe('Edited later');
    expect(screen.queryByRole('button', { name: 'Put Back' })).toBeNull();
    // Its card went with the copy: the page heading takes the focus.
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus());
    expect(window.localStorage.getItem(PREVIOUS_DATA_KEY)).toBeNull();
  });

  it('names the project that changed when an update can no longer be put back', async () => {
    const { user, dialog } = await choose(EDITED());
    await user.click(confirm(dialog));
    await waitFor(() => expect(success).toHaveBeenCalled());
    savedElsewhere(HFFR, { name: 'Renamed by a colleague' });
    await undo(success);
    await waitFor(() => expect(error).toHaveBeenCalledWith('Nothing was undone. “Renamed by a colleague” has changed since.'));
  });

  it('Undo on the first of two updates takes back that one, and keeps the copy of the second', async () => {
    const { user, dialog } = await choose(EDITED());
    await user.click(confirm(dialog));
    await waitFor(() => expect(success).toHaveBeenCalledTimes(1));
    const first = { mock: { calls: [success.mock.calls[0]!] } };
    await user.upload(screen.getByTestId('update-csv-file-input'), new File(['name,sponsor\nBio-Based TPE,Dana'], 'second.csv', { type: 'text/csv' }));
    const second = useStore.getState().prismProjects.find(({ name }) => name === 'Bio-Based TPE');
    await user.click(confirm(await screen.findByRole('alertdialog')));
    await waitFor(() => expect(success).toHaveBeenCalledTimes(2));

    await undo(first);
    await waitFor(() => expect(project(HFFR)?.financials.devCost).toBe(1_400_000));
    expect(useStore.getState().prismProjects.find(({ name }) => name === (second?.name ?? 'Bio-Based TPE'))?.sponsor).toBe('Dana');
    expect(getPreviousDataInfo()).toMatchObject({ replacedBy: 'second.csv', isUpdate: true });
  });

  it('shows what the cells do not say, dates as dates and a blank as a dash', async () => {
    const { dialog } = await choose('name,payoff_pv,target_launch_date,validation_cost\nHalogen-Free Flame-Retardant PA6,20000000,2029-02-03,0');
    expect(within(dialog).getByRole('rowheader', { name: 'Halogen-Free Flame-Retardant PA6' })).toBeInTheDocument();
    expect(within(dialog).getByText('Replaces 6 yearly cash flows')).toBeInTheDocument();
    expect(within(dialog).getByRole('row', { name: /^target_launch_date .* Feb 3, 2029$/ })).toBeInTheDocument();
    expect(within(dialog).getByRole('row', { name: /^validation_cost \S+ \$0$/ })).toBeInTheDocument();
  });

  it('says that the copy an earlier replace kept goes', async () => {
    await replaceAll(emptySnapshot(materials.portfolio.settings), { replacedBy: 'portfolio.json' });
    await replaceAll(demoSnapshot(materials), { replacedBy: 'portfolio.json' });
    await reloadSharedData();
    const { dialog } = await choose(EDITED());
    expect(within(dialog).getByText('The copy from before portfolio.json goes: only the last one is kept.')).toBeInTheDocument();
  });

  it('a file that changes nothing says so and offers no confirm', async () => {
    const { dialog } = await choose(exported());
    expect(within(dialog).getByRole('heading', { name: 'projects.csv changes nothing' })).toBeInTheDocument();
    expect(dialog).toHaveAccessibleDescription('11 projects unchanged');
    expect(within(dialog).getAllByRole('button').map((button) => button.textContent)).toEqual(['Close']);
  });

  it('opens nothing while a load has failed, and names it', async () => {
    const text = EDITED();
    setDAL({ ...localStorageDAL, projects: { ...localStorageDAL.projects, list: () => Promise.reject(new Error('500')) } });
    render(<DataManagementTab />);
    await userEvent.setup().upload(screen.getByTestId('update-csv-file-input'), fileOf(text));
    await waitFor(() => expect(error).toHaveBeenCalledWith('projects.csv was not imported. Projects could not be loaded. Try again first.'));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    setDAL(localStorageDAL);
    await reloadSharedData();
  });

  it('counts what the projects grow by as well as the copy: it says there is no room, and the update still goes in', async () => {
    const text = `name,description\n${useStore.getState().prismProjects.map(({ name }) => `"${name}",${'long '.repeat(600)}`).join('\n')}`;
    window.localStorage.setItem('filler', 'x'.repeat(5_000_000 - Object.values(stored()).join('').length - 62_000));
    const { user, dialog } = await choose(text);
    expect(within(dialog).getByText(/no room to keep a copy/)).toBeInTheDocument();
    await user.click(confirm(dialog));
    await waitFor(() => expect(success).toHaveBeenCalledWith('projects.csv: 11 projects updated'));
  });

  it('without room for a copy, says it cannot be undone, stores the list and leaves the older copy', async () => {
    await replaceAll(emptySnapshot(materials.portfolio.settings));
    await replaceAll(demoSnapshot(materials), { replacedBy: 'portfolio.json' });
    await reloadSharedData();
    const older = window.localStorage.getItem(PREVIOUS_DATA_KEY);
    expect(older).toContain('portfolio.json');
    window.localStorage.setItem('filler', 'x'.repeat(5_000_000 - Object.values(stored()).join('').length - 5_000));
    const { user, dialog } = await choose(EDITED());
    expect(within(dialog).getByText(/no room to keep a copy/)).toBeInTheDocument();
    expect(within(dialog).queryByText(/The copy from before/)).toBeNull();
    await user.click(confirm(dialog));
    await waitFor(() => expect(success).toHaveBeenCalledWith('projects.csv: 1 project updated, 1 added'));
    expect(window.localStorage.getItem(PREVIOUS_DATA_KEY)).toBe(older);
  });
});
