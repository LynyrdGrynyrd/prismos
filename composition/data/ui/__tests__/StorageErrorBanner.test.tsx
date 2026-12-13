import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';

import { localStorageDAL, resetStorageFailuresForTests } from '@/composition/data/dal-client';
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

    await user.click(screen.getByRole('button', { name: 'Download raw data' }));
    expect(await blobs[0]?.text()).toBe(RAW);
    expect(window.localStorage.getItem(KEY)).toBe(RAW);
    expect(screen.getByRole('alert')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reset this data' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(window.localStorage.getItem(KEY)).toBe('[]');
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
});
