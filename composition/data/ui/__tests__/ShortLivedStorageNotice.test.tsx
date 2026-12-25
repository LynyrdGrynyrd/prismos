import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';

const state = vi.hoisted(() => ({ prismPortfolio: null as { id: string } | null, prismProjects: [{ id: 'mine' }] as { id: string }[] }));
const exportPortfolio = vi.hoisted(() => vi.fn());
vi.mock('@/composition/store', () => ({ useStore: (selector: (s: typeof state) => unknown) => selector(state) }));
vi.mock('../export-portfolio', () => ({ exportPortfolio }));
vi.mock('@/composition/data/ui/export-portfolio', () => ({ exportPortfolio }));

import { ShortLivedStorageNotice } from '../ShortLivedStorageNotice';

const WARNING = /deletes a site’s data after 7 days/;
const browser = (vendor: string, persisted: boolean) => {
  vi.spyOn(navigator, 'vendor', 'get').mockReturnValue(vendor);
  Object.defineProperty(navigator, 'storage', { configurable: true, value: { persisted: () => Promise.resolve(persisted) } });
};
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('the notice that this browser may delete the data', () => {
  beforeEach(() => {
    window.localStorage.clear();
    state.prismPortfolio = null;
    state.prismProjects = [{ id: 'mine' }];
    exportPortfolio.mockReset().mockResolvedValue(true);
  });
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'storage');
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('shows in Safari over your own projects, and stays away once the data is exported', async () => {
    browser('Apple Computer, Inc.', false);
    const { container, unmount } = render(<ShortLivedStorageNotice />);
    expect(await screen.findByText(WARNING)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.click(screen.getByRole('button', { name: 'Export JSON' }));
    await waitFor(() => expect(screen.queryByText(WARNING)).toBeNull());
    unmount();
    render(<ShortLivedStorageNotice />);
    await settle();
    expect(screen.queryByText(WARNING)).toBeNull();
  });

  it('stays when the export failed, and goes on Dismiss', async () => {
    browser('Apple Computer, Inc.', false);
    exportPortfolio.mockResolvedValue(false);
    render(<ShortLivedStorageNotice />);
    await userEvent.click(await screen.findByRole('button', { name: 'Export JSON' }));
    expect(screen.getByText(WARNING)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText(WARNING)).toBeNull();
  });

  it.each([
    ['another browser', () => browser('Google Inc.', false)],
    ['a Safari that agreed to keep the data', () => browser('Apple Computer, Inc.', true)],
    ['sample data', () => { browser('Apple Computer, Inc.', false); state.prismPortfolio = { id: 'demo-portfolio-materials' }; state.prismProjects = [{ id: 'proj-hffr-pa6' }]; }],
    ['team mode', () => { browser('Apple Computer, Inc.', false); vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true'); }],
  ])('says nothing in %s', async (_, given) => {
    given();
    render(<ShortLivedStorageNotice />);
    await settle();
    expect(screen.queryByText(WARNING)).toBeNull();
  });
});
