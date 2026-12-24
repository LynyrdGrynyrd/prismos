import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';

import { localStorageDAL, resetStorageFailuresForTests, watchSharedData } from '@/composition/data/dal-client';
import { getPreviousDataInfo } from '@/composition/data/previous-data';
import { replaceAll } from '@/composition/data/replace-all';
import { demoSnapshot } from '@/composition/data/replace-all-snapshot';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { useStore } from '@/composition/store';
import { reloadSharedData } from '@/composition/store/reload-shared-data';
import { setDAL } from '@/composition/store/dal-provider';

import { StorageErrorBanner } from '../StorageErrorBanner';

const KEY = 'prismos-prism-projects';
const RAW = '[{"id":"half a projec';

describe('StorageErrorBanner', () => {
  beforeEach(() => {
    resetStorageFailuresForTests();
    window.localStorage.clear();
    setDAL(localStorageDAL);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('renders nothing while every key reads', () => {
    const { container } = render(<StorageErrorBanner />);
    expect(container).toBeEmptyDOMElement();
  });

  it('appears when a read fails, downloads the raw value untouched, and resets on request', async () => {
    const user = userEvent.setup();
    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((blob: Blob) => {
      blobs.push(blob);
      return 'blob:raw';
    });
    URL.revokeObjectURL = vi.fn();
    const { container } = render(<StorageErrorBanner />);

    window.localStorage.setItem(KEY, RAW);
    await act(() => localStorageDAL.projects.list());

    expect(screen.getByRole('alert')).toHaveTextContent('Saved projects could not be read');
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole('button', { name: 'Download raw projects data' }));
    expect(await blobs[0]?.text()).toBe(RAW);
    expect(window.localStorage.getItem(KEY)).toBe(RAW);
    expect(screen.getByRole('alert')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reset projects' }));
    await user.click(screen.getByRole('button', { name: 'Delete and reset' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(window.localStorage.getItem(KEY)).toBe('[]');
  });

  // One press deleted data the user might have repaired.
  it('asks before resetting, keeps the data on Cancel, and focuses the page heading after', async () => {
    const user = userEvent.setup();
    render(
      <>
        <h1>Dashboard</h1>
        <StorageErrorBanner />
      </>,
    );
    window.localStorage.setItem(KEY, RAW);
    await act(() => localStorageDAL.projects.list());

    await user.click(screen.getByRole('button', { name: 'Reset projects' }));
    expect(screen.getByRole('alertdialog', { name: 'Delete the saved projects?' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(window.localStorage.getItem(KEY)).toBe(RAW);
    expect(screen.getByRole('button', { name: 'Reset projects' })).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Reset projects' }));
    await user.click(screen.getByRole('button', { name: 'Delete and reset' }));
    await waitFor(() => expect(window.localStorage.getItem(KEY)).toBe('[]'));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Dashboard' })).toHaveFocus());
  });

  it.each([
    ['prismos-objectives', 'objectives', () => localStorageDAL.objectives.list()],
    ['prismos-scorecards', 'scorecards', () => localStorageDAL.scorecards.list()],
  ] as const)('names %s by what it holds', async (key, label, read) => {
    render(<StorageErrorBanner />);

    window.localStorage.setItem(key, RAW);
    await act(async () => {
      await read();
    });

    expect(screen.getByRole('alert')).toHaveTextContent(`Saved ${label} could not be read`);
  });

  it('says when the saved data was cleared under the page, and saves the page\'s copy again', async () => {
    const user = userEvent.setup();
    const [materials] = DEMO_SETS;
    await replaceAll(demoSnapshot(materials));
    await reloadSharedData();
    const stop = watchSharedData(() => {});
    onTestFinished(stop);
    const { container } = render(<StorageErrorBanner />);

    window.localStorage.clear();
    await act(() => useStore.getState().updatePrismIdea(materials.ideas[0]!.id, { title: 'Typed after' }));

    expect(screen.getByRole('alert')).toHaveTextContent('saved data was cleared while this page was open');
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole('button', { name: 'Save this page’s data again' }));

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect((await localStorageDAL.projects.list()).map((p) => p.id)).toEqual(materials.projects.map((p) => p.id));
    // What was typed since is the page's copy too.
    expect((await localStorageDAL.ideas.list()).map((idea) => idea.title)).toContain('Typed after');
  });

  it('after another tab has filled storage since, saves the page\'s copy and keeps the other under Previous Data', async () => {
    const user = userEvent.setup();
    const [materials, cooper] = DEMO_SETS;
    await replaceAll(demoSnapshot(materials));
    await reloadSharedData();
    onTestFinished(watchSharedData((kinds) => void reloadSharedData(kinds)));
    render(<StorageErrorBanner />);
    window.localStorage.clear();
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: null })));
    // The page a new tab opens stores the sample data.
    window.localStorage.setItem(KEY, JSON.stringify(cooper!.projects));
    window.localStorage.setItem('prismos-prism-portfolio', JSON.stringify(cooper!.portfolio));
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: KEY })));
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(screen.getByRole('alert')).toHaveTextContent('saved data was cleared while this page was open');
    await user.click(screen.getByRole('button', { name: 'Save this page’s data again' }));

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect((await localStorageDAL.projects.list()).map((p) => p.id)).toEqual(materials.projects.map((p) => p.id));
    expect(getPreviousDataInfo()).toMatchObject({ projects: cooper!.projects.length, replacedBy: 'an open page’s data' });
  });

  it('asks before the page with the only copy is left, until that copy is exported', async () => {
    const user = userEvent.setup();
    URL.createObjectURL = vi.fn(() => 'blob:export');
    URL.revokeObjectURL = vi.fn();
    const [materials] = DEMO_SETS;
    await replaceAll(demoSnapshot(materials));
    await reloadSharedData();
    onTestFinished(watchSharedData(() => {}));
    render(<StorageErrorBanner />);
    const leaves = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    expect(leaves()).toBe(true);

    window.localStorage.clear();
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: null })));
    expect(leaves()).toBe(false);

    // Also when the tab that filled storage since runs a newer version.
    window.localStorage.setItem('prismos-data-format', '99.0.0');
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: 'prismos-data-format' })));
    await user.click(screen.getByRole('button', { name: 'Export JSON' }));
    await waitFor(() => expect(leaves()).toBe(true));
  });

  it('says how many records it cannot read, and how many a reset keeps', async () => {
    const user = userEvent.setup();
    const [first, second, third] = DEMO_SETS[0].projects;
    render(<StorageErrorBanner />);
    window.localStorage.setItem(KEY, JSON.stringify([first, { ...second, stage: 'unknown' }, third]));
    await act(() => localStorageDAL.projects.list());

    expect(screen.getByRole('alert')).toHaveTextContent('1 of 3 saved projects could not be read, so no change to projects is saved.');
    await user.click(screen.getByRole('button', { name: 'Reset projects' }));
    expect(screen.getByRole('alertdialog', { name: 'Delete the projects that could not be read?' })).toHaveTextContent(
      '1 unread record is deleted. The 2 that could be read stay. Download the data first to keep a copy.',
    );
  });

  it('asks for a reload when a newer version has saved the data', async () => {
    window.localStorage.setItem('prismos-data-format', '99.0.0');
    const { container } = render(<StorageErrorBanner />);
    await act(async () => onTestFinished(watchSharedData(() => {})));

    expect(screen.getByRole('alert')).toHaveTextContent('A newer version of PrismOS has saved your data, so changes on this page are not saved.');
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  // With two keys unreadable, both banners had a "Download raw data" and a "Reset this data".
  it('names each banner\'s buttons after the data they act on', async () => {
    render(<StorageErrorBanner />);
    window.localStorage.setItem(KEY, RAW);
    window.localStorage.setItem('prismos-objectives', RAW);
    await act(async () => {
      await localStorageDAL.projects.list();
      await localStorageDAL.objectives.list();
    });

    expect(screen.getByRole('button', { name: 'Reset projects' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reset objectives' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Download raw objectives data' })).toBeInTheDocument();
  });
});
