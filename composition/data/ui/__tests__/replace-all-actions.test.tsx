import fs from 'node:fs';
import path from 'node:path';

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';

import { replaceAll } from '@/composition/data/replace-all';
import { exportToJson } from '@/composition/data/import-export';
import { localStorageDAL } from '@/composition/data/dal-client';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { useStore } from '@/composition/store';
import { setDAL } from '@/composition/store/dal-provider';
import { PRISMOS_KEYS } from '@/platform/storage/client-storage';

import { WelcomeDismissContext } from '@/modules/onboarding/ui/EmptyStateActions';

import { DataManagementTab } from '../DataManagementTab';
import { DemoDataBanner } from '../DemoDataBanner';
import { ExploreDemoData } from '../ExploreDemoData';

vi.mock('@/composition/data/replace-all', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/composition/data/replace-all')>();
  return { ...actual, replaceAll: vi.fn(actual.replaceAll) };
});

const [materials] = DEMO_SETS;
const JSON_FILE = new File([exportToJson(materials.projects, materials.ideas, materials.portfolio)], 'portfolio.json', {
  type: 'application/json',
});
const CSV_FILE = new File(
  [fs.readFileSync(path.resolve(process.cwd(), 'public/prismos-import-template.csv'), 'utf-8')],
  'projects.csv',
  { type: 'text/csv' },
);

function storedKeys(): Record<string, string | null> {
  return Object.fromEntries(PRISMOS_KEYS.map((key) => [key, window.localStorage.getItem(key)]));
}

async function loadStore(): Promise<void> {
  const state = useStore.getState();
  await Promise.all([
    state.loadPrismData(),
    state.loadPortfolioSettings(),
    state.loadGateReviews(),
    state.loadScenarios(),
    state.loadPostLaunchReviews(),
  ]);
}

type Action = {
  name: string;
  title: string;
  open: (user: UserEvent) => Promise<void>;
};

const ACTIONS: Action[] = [
  {
    name: 'Import JSON',
    title: 'Replace all data with portfolio.json?',
    open: async (user) => {
      render(<DataManagementTab />);
      await user.upload(screen.getByTestId('import-file-input'), JSON_FILE);
    },
  },
  {
    name: 'Import CSV',
    title: 'Replace all data with projects.csv?',
    open: async (user) => {
      render(<DataManagementTab />);
      await user.upload(screen.getByTestId('import-csv-file-input'), CSV_FILE);
    },
  },
  {
    name: 'Load Demo',
    title: 'Replace all data with Cooper Case Studies?',
    open: async (user) => {
      render(<DataManagementTab />);
      await user.click(screen.getByRole('button', { name: 'Load Cooper Case Studies' }));
    },
  },
  {
    name: 'Clear All',
    title: 'Clear all portfolio data?',
    open: async (user) => {
      render(<DataManagementTab />);
      await user.click(screen.getByTestId('clear-all-btn'));
    },
  },
  {
    name: 'Start Fresh',
    title: 'Start fresh with an empty portfolio?',
    open: async (user) => {
      render(<DemoDataBanner />);
      await user.click(screen.getByRole('button', { name: 'Start Fresh' }));
    },
  },
  {
    name: 'banner import',
    title: 'Replace all data with portfolio.json?',
    open: async (user) => {
      const { container } = render(<DemoDataBanner />);
      const input = container.querySelector<HTMLInputElement>('input[type="file"]');
      if (!input) throw new Error('the banner has no file input');
      await user.upload(input, JSON_FILE);
    },
  },
];

const FILE_INPUTS: { name: string; input: () => HTMLInputElement }[] = [
  {
    name: 'Import JSON',
    input: () => {
      render(<DataManagementTab />);
      return screen.getByTestId<HTMLInputElement>('import-file-input');
    },
  },
  {
    name: 'Import CSV',
    input: () => {
      render(<DataManagementTab />);
      return screen.getByTestId<HTMLInputElement>('import-csv-file-input');
    },
  },
  {
    name: 'banner import',
    input: () => {
      const { container } = render(<DemoDataBanner />);
      const input = container.querySelector<HTMLInputElement>('input[type="file"]');
      if (!input) throw new Error('the banner has no file input');
      return input;
    },
  },
];

describe('replace-all actions', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    vi.mocked(replaceAll).mockClear();
    setDAL(localStorageDAL);
    await replaceAll({
      projects: materials.projects,
      ideas: materials.ideas,
      portfolio: materials.portfolio,
      gateReviews: [],
      postLaunchReviews: [],
      scenarios: [],
    });
    window.localStorage.setItem('prismos-reviewer-name', 'Dana');
    await loadStore();
    vi.mocked(replaceAll).mockClear();
  });

  it.each(ACTIONS)('$name opens the dialog, and Cancel changes nothing', async ({ title, open }) => {
    const user = userEvent.setup({ applyAccept: false });
    const before = storedKeys();

    await open(user);

    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByRole('heading', { name: title })).toBeInTheDocument();
    expect(within(dialog).getByRole('row', { name: /^Projects/ })).toHaveTextContent(
      String(materials.projects.length),
    );
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    expect(await axe(dialog)).toHaveNoViolations();

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(replaceAll).not.toHaveBeenCalled();
    expect(storedKeys()).toEqual(before);
  });

  it.each(FILE_INPUTS)('$name refuses a file over 4 MB without reading it', async ({ input }) => {
    const error = vi.spyOn(toast, 'error');
    onTestFinished(() => error.mockRestore());
    const big = new File(['{}'], 'big.csv', { type: 'text/csv' });
    Object.defineProperty(big, 'size', { value: 4 * 1024 * 1024 + 1 });
    const text = vi.spyOn(big, 'text');

    await userEvent.setup({ applyAccept: false }).upload(input(), big);

    await waitFor(() => expect(error).toHaveBeenCalledWith('big.csv is larger than the 4 MB import limit.'));
    expect(text).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('counts stored records that no page has loaded yet', async () => {
    const projectId = materials.projects[0]?.id ?? '';
    await replaceAll({
      projects: materials.projects,
      ideas: materials.ideas,
      portfolio: materials.portfolio,
      gateReviews: [
        {
          id: 'gr-1',
          projectId,
          gateNumber: 3,
          reviewDate: '2026-04-10T00:00:00.000Z',
          attendees: [],
          deliverables: [],
          decision: 'go',
          rationale: 'Ready',
          createdAt: '2026-04-10T00:00:00.000Z',
          updatedAt: '2026-04-10T00:00:00.000Z',
        },
      ],
      postLaunchReviews: [],
      scenarios: [],
    });
    useStore.setState({ gateReviews: [] });
    const user = userEvent.setup();
    render(<DataManagementTab />);

    await user.click(screen.getByRole('button', { name: 'Load Cooper Case Studies' }));

    const dialog = await screen.findByRole('alertdialog');
    await waitFor(() => expect(within(dialog).getByRole('row', { name: /^Gate reviews/ })).toHaveTextContent(/^Gate reviews\s*1\s*0$/));
  });

  it('confirming reloads the store from the DAL without reloading the page', async () => {
    const user = userEvent.setup();
    render(<DataManagementTab />);

    await user.click(screen.getByRole('button', { name: 'Load Cooper Case Studies' }));
    await user.click(screen.getByRole('button', { name: 'Replace all data' }));

    const cooper = DEMO_SETS[1];
    await waitFor(() => expect(useStore.getState().prismPortfolio?.id).toBe(cooper?.portfolio.id));
    expect(useStore.getState().prismProjects).toHaveLength(cooper?.projects.length ?? -1);
    expect(replaceAll).toHaveBeenCalledOnce();
  });

  it('Clear All forgets the reviewer name', async () => {
    const user = userEvent.setup();
    render(<DataManagementTab />);

    await user.click(screen.getByTestId('clear-all-btn'));
    await user.click(screen.getByRole('button', { name: 'Yes, clear everything' }));

    await waitFor(() => expect(useStore.getState().prismProjects).toEqual([]));
    expect(window.localStorage.getItem('prismos-reviewer-name')).toBeNull();
  });
});

describe('Explore Demo Data', () => {
  const empty = {
    projects: [],
    ideas: [],
    portfolio: { ...materials.portfolio, id: 'my-portfolio', name: 'Mine' },
    gateReviews: [],
    postLaunchReviews: [],
    scenarios: [],
  };

  function renderButton(dismiss = vi.fn()) {
    render(
      <WelcomeDismissContext.Provider value={dismiss}>
        <ExploreDemoData />
      </WelcomeDismissContext.Provider>,
    );
    return dismiss;
  }

  beforeEach(() => {
    window.localStorage.clear();
    vi.mocked(replaceAll).mockClear();
    setDAL(localStorageDAL);
  });

  it('loads the demo at once when there is nothing to lose, then closes the card', async () => {
    await replaceAll(empty);
    await loadStore();
    vi.mocked(replaceAll).mockClear();
    const user = userEvent.setup();
    const dismiss = renderButton();

    await user.click(screen.getByRole('button', { name: 'Explore Demo Data' }));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    await waitFor(() => expect(useStore.getState().prismProjects).toHaveLength(materials.projects.length));
    expect(useStore.getState().prismPortfolio?.id).toBe(materials.portfolio.id);
    expect(dismiss).toHaveBeenCalledOnce();
  });

  it('asks first when other data would be replaced', async () => {
    await replaceAll({ ...empty, ideas: materials.ideas.slice(0, 1) });
    await loadStore();
    vi.mocked(replaceAll).mockClear();
    const before = storedKeys();
    const user = userEvent.setup();
    const dismiss = renderButton();

    await user.click(screen.getByRole('button', { name: 'Explore Demo Data' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByRole('heading', { name: 'Replace all data with Specialty Materials?' })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(replaceAll).not.toHaveBeenCalled();
    expect(storedKeys()).toEqual(before);
    expect(dismiss).not.toHaveBeenCalled();
  });

  it('only closes the card when a demo is already showing', async () => {
    await replaceAll({ ...empty, projects: materials.projects, ideas: materials.ideas, portfolio: materials.portfolio });
    await loadStore();
    vi.mocked(replaceAll).mockClear();
    window.scrollTo = vi.fn();
    const user = userEvent.setup();
    const dismiss = renderButton();

    await user.click(screen.getByRole('button', { name: 'Explore Demo Data' }));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(replaceAll).not.toHaveBeenCalled();
    expect(dismiss).toHaveBeenCalledOnce();
  });
});
