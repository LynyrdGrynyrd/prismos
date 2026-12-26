import fs from 'node:fs';
import path from 'node:path';

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';

import { replaceAll } from '@/composition/data/replace-all';
import { exportToJson } from '@/composition/data/import-export';
import { localStorageDAL, resetStorageFailuresForTests } from '@/composition/data/dal-client';
import { deletePreviousData, getPreviousDataInfo } from '@/composition/data/previous-data';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { useStore } from '@/composition/store';
import { DalHttpError, setDAL, StorageFullError } from '@/composition/store/dal-provider';
import { noteUnreadRecords } from '@/composition/data/unread-records';
import { STORED_KEYS } from '@/platform/storage/client-storage';
import { DEFAULT_PORTFOLIO_SETTINGS, portfolioAnalytics } from '@/modules/portfolio/model';


import { DataManagementTab } from '../DataManagementTab';
import { DemoDataBanner } from '../DemoDataBanner';
import { ExploreDemoData } from '../ExploreDemoData';
import { exportPortfolio } from '../export-portfolio';
import { applyReplaceAll } from '../ReplaceAllDialog';
import type { ReplaceAllRequest } from '../replace-all-requests';
import { StorageErrorBanner } from '../StorageErrorBanner';

// Over an empty portfolio the strip offers Add Project, whose dialog reads the app router.
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

vi.mock('@/composition/data/replace-all', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/composition/data/replace-all')>();
  return { ...actual, replaceAll: vi.fn(actual.replaceAll) };
});

const [materials] = DEMO_SETS;
const JSON_FILE = new File(
  [
    exportToJson({
      projects: materials.projects,
      ideas: materials.ideas,
      portfolio: materials.portfolio,
      gateReviews: [],
      postLaunchReviews: [],
      scenarios: [],
      objectives: materials.objectives,
      scorecards: [],
    }),
  ],
  'portfolio.json',
  { type: 'application/json' },
);
const PROJECT_ID = materials.projects[0]?.id ?? '';
const STAMP = '2026-04-10T00:00:00.000Z';
/** One gate review, post-launch review and scenario: the parts envelope 1.1.0 added. */
const EVERY_OTHER_ENTITY = {
  gateReviews: [
    {
      id: 'gr-1',
      projectId: PROJECT_ID,
      gateNumber: 3,
      reviewDate: STAMP,
      attendees: [{ id: 'att-1', name: 'Alice', role: 'Director', signedOff: true }],
      deliverables: [],
      mustMeet: [],
      shouldMeet: [],
      decision: 'go' as const,
      rationale: 'Ready',
      createdAt: STAMP,
      updatedAt: STAMP,
    },
  ],
  postLaunchReviews: [
    {
      id: 'plr-1',
      projectId: PROJECT_ID,
      reviewType: 'final' as const,
      actualRevenue12m: 1_200_000,
      projectedRevenue12m: 1_000_000,
      actualTotalCost: 450_000,
      projectedTotalCost: 400_000,
      actualLaunchDate: '2026-03-01',
      targetLaunchDate: '2026-02-15',
      metFinancialObjectives: true,
      lessonsLearned: 'Plan the launch early.',
      lessonTags: ['launch'],
      reviewedBy: 'Alice',
      reviewedAt: STAMP,
      createdAt: STAMP,
      updatedAt: STAMP,
    },
  ],
  scenarios: [
    {
      id: 'scenario-1',
      name: 'Budget cut',
      includedProjectIds: [PROJECT_ID],
      createdAt: STAMP,
      updatedAt: STAMP,
    },
  ],
  objectives: [
    {
      id: 'okr-speed',
      portfolioId: 'demo-portfolio-materials',
      title: 'Qualify faster',
      owner: '',
      period: '2027',
      sortOrder: 0,
      keyResults: [{ id: 'okr-speed-kr-1', title: 'Lab-trial pass rate', unit: '%', baseline: 55, target: 70, current: 61, dueDate: null }],
      createdAt: STAMP,
      updatedAt: STAMP,
    },
  ],
  scorecards: [
    {
      id: 'scorecard-1',
      projectId: materials.projects[0]!.id,
      kind: 'vbs-2023' as const,
      gateNumber: 3,
      raters: [{ id: 'gk-1', name: 'Ana Ruiz', role: 'gatekeeper' as const, scores: { S1: 8 }, scoredAt: STAMP }],
      createdAt: STAMP,
      updatedAt: STAMP,
    },
  ],
};
const CSV_FILE = new File(
  [fs.readFileSync(path.resolve(process.cwd(), 'public/pippin-import-template.csv'), 'utf-8')],
  'projects.csv',
  { type: 'text/csv' },
);

function storedKeys(): Record<string, string | null> {
  return Object.fromEntries(STORED_KEYS.map((key) => [key, window.localStorage.getItem(key)]));
}

async function loadStore(): Promise<void> {
  const state = useStore.getState();
  await Promise.all([
    state.loadPrismData(),
    state.loadGateReviews(),
    state.loadScenarios(),
    state.loadPostLaunchReviews(),
    state.loadObjectives(),
    state.loadScorecards(),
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
    resetStorageFailuresForTests();
    deletePreviousData();
    useStore.setState({ loadFailures: [] });
    vi.mocked(replaceAll).mockClear();
    setDAL(localStorageDAL);
    await replaceAll({
      projects: materials.projects,
      ideas: materials.ideas,
      portfolio: materials.portfolio,
      gateReviews: [],
      postLaunchReviews: [],
      scenarios: [],
      objectives: materials.objectives,
      scorecards: EVERY_OTHER_ENTITY.scorecards,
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

  it.each(FILE_INPUTS)('$name refuses a file over 25 MB without reading it', async ({ input }) => {
    const error = vi.spyOn(toast, 'error');
    onTestFinished(() => error.mockRestore());
    const big = new File(['{}'], 'big.csv', { type: 'text/csv' });
    Object.defineProperty(big, 'size', { value: 25 * 1024 * 1024 + 1 });
    const text = vi.spyOn(big, 'text');

    await userEvent.setup({ applyAccept: false }).upload(input(), big);

    await waitFor(() => expect(error).toHaveBeenCalledWith('big.csv is larger than the 25 MB import limit.'));
    expect(text).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  // In DB mode every replace rewrites the whole team's data on the server.
  it.each([
    { name: 'Import JSON', title: "Replace the team's data with portfolio.json?" },
    { name: 'Load Demo', title: "Replace the team's data with Cooper Case Studies?" },
    { name: 'Clear All', title: "Clear the team's portfolio data?" },
    { name: 'Start Fresh', title: "Replace the team's data with an empty portfolio?" },
  ])('in DB mode $name names the team in the dialog', async ({ name, title }) => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    onTestFinished(() => {
      vi.unstubAllEnvs();
    });
    const user = userEvent.setup({ applyAccept: false });

    await ACTIONS.find((action) => action.name === name)!.open(user);

    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByRole('heading', { name: title })).toBeInTheDocument();
    // The team's undo copy lives in the page, so the dialog offers a file that lasts.
    expect(within(dialog).getByText(/kept by this page only/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Export JSON' })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(replaceAll).not.toHaveBeenCalled();
  });

  it('shows a member who is not a director the export only', () => {
    useStore.setState({ viewerRole: 'evaluator' });
    onTestFinished(() => useStore.setState({ viewerRole: null }));
    render(<DataManagementTab />);
    expect(screen.getByRole('button', { name: /Export JSON/ })).toBeInTheDocument();
    for (const name of [/with JSON/, /with CSV/, /from CSV/, /Clear All Data/, /^Load /]) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
  });

  it('in DB mode the Danger Zone says Clear All deletes the team\'s data on the server', () => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    onTestFinished(() => {
      vi.unstubAllEnvs();
    });
    render(<DataManagementTab />);
    expect(
      screen.getByText("Delete the team's portfolio data on the server. One copy stays under Previous Data until you close this tab or sign out."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/from this browser/)).not.toBeInTheDocument();
  });

  it('Escape hands focus back to the button that opened the dialog', async () => {
    const user = userEvent.setup();
    render(<DataManagementTab />);
    const opener = screen.getByRole('button', { name: 'Load Cooper Case Studies' });

    await user.click(opener);
    expect(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(opener).toHaveFocus();
  });

  // fireEvent.click moves no focus, as a click in Safari: <body> is no opener to go back to.
  it('Escape hands focus to the page heading when the click left the button without it', async () => {
    render(
      <>
        <h1>Settings</h1>
        <DataManagementTab />
      </>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Load Cooper Case Studies' }));
    fireEvent.keyDown(await screen.findByRole('alertdialog'), { key: 'Escape' });

    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus());
  });

  it('Clear All confirms with a destructive button, then hands focus back to Clear All', async () => {
    const user = userEvent.setup();
    render(<DataManagementTab />);
    const opener = screen.getByTestId('clear-all-btn');

    await user.click(opener);
    const confirm = within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Yes, clear everything' });
    expect(confirm).toHaveClass('bg-destructive');
    await user.click(confirm);

    await waitFor(() => expect(useStore.getState().prismProjects).toEqual([]));
    expect(opener).toHaveFocus();
  });

  it('a replace that removes its opener hands focus to the page heading; Start fresh confirms as destructive', async () => {
    const user = userEvent.setup();
    render(
      <>
        <h1>Portfolio Dashboard</h1>
        <DemoDataBanner />
      </>,
    );

    await user.click(screen.getByRole('button', { name: 'Start Fresh' }));
    expect(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Start fresh' })).toHaveClass('bg-destructive');
    await user.click(screen.getByRole('button', { name: 'Start fresh' }));

    expect(await screen.findByText('No projects yet.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus());
  });

  it("names the export files with today in the user's time zone: 8:30pm on Dec 14 in Los Angeles is Dec 14", async () => {
    vi.stubEnv('TZ', 'America/Los_Angeles');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-15T04:30:00Z'));
    const names: string[] = [];
    const { createObjectURL, revokeObjectURL } = URL;
    URL.createObjectURL = () => 'blob:export';
    URL.revokeObjectURL = () => {};
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download);
    });
    onTestFinished(() => {
      Object.assign(URL, { createObjectURL, revokeObjectURL });
      click.mockRestore();
      vi.useRealTimers();
      vi.unstubAllEnvs();
    });
    const user = userEvent.setup();
    render(<DataManagementTab />);

    await user.click(screen.getByTestId('export-csv-btn'));
    await user.click(screen.getByTestId('export-json-btn'));

    await waitFor(() => expect(names).toEqual(['pippin-projects-2026-12-14.csv', 'pippin-export-2026-12-14.json']));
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
          mustMeet: [],
          shouldMeet: [],
          decision: 'go',
          rationale: 'Ready',
          createdAt: '2026-04-10T00:00:00.000Z',
          updatedAt: '2026-04-10T00:00:00.000Z',
        },
      ],
      postLaunchReviews: [],
      scenarios: [],
    });
    useStore.setState({ gateReviews: [], isGateReviewsHydrated: false });
    const user = userEvent.setup();
    render(<DataManagementTab />);

    await user.click(screen.getByRole('button', { name: 'Load Cooper Case Studies' }));

    const dialog = await screen.findByRole('alertdialog');
    await waitFor(() => expect(within(dialog).getByRole('row', { name: /^Gate reviews/ })).toHaveTextContent(/^Gate reviews\s*1\s*10$/));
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

  it.each(FILE_INPUTS.filter(({ name }) => name !== 'Import CSV'))(
    "$name brings in a 1.1.0 file's reviews, scenarios and analytics",
    async ({ input }) => {
      // Files exported by an older version kept revenue and the gridlock threshold beside the portfolio.
      const exported: object = JSON.parse(
        exportToJson({ projects: materials.projects, ideas: materials.ideas, portfolio: materials.portfolio, ...EVERY_OTHER_ENTITY }),
      );
      const file = new File(
        [JSON.stringify({ ...exported, analytics: { portfolioRevenue: 90_000_000, gridlockThreshold: 7 } })],
        'backup.json',
        { type: 'application/json' },
      );
      const user = userEvent.setup({ applyAccept: false });

      await user.upload(input(), file);
      const dialog = await screen.findByRole('alertdialog');
      for (const row of ['Gate reviews', 'Post-launch reviews', 'Scenarios', 'Objectives', 'VBS and SPARK scorecards']) {
        expect(within(dialog).getByRole('row', { name: new RegExp(`^${row}`) })).toHaveTextContent(/1$/);
      }
      await user.click(within(dialog).getByRole('button', { name: 'Replace all data' }));

      await waitFor(() => expect(portfolioAnalytics(useStore.getState().portfolioSettings).portfolioRevenue).toBe(90_000_000));
      const state = useStore.getState();
      expect(portfolioAnalytics(state.portfolioSettings).gridlockThreshold).toBe(7);
      expect([state.gateReviews, state.postLaunchReviews, state.scenarios, state.objectives, state.scorecards]).toEqual([
        EVERY_OTHER_ENTITY.gateReviews,
        EVERY_OTHER_ENTITY.postLaunchReviews,
        EVERY_OTHER_ENTITY.scenarios,
        EVERY_OTHER_ENTITY.objectives,
        EVERY_OTHER_ENTITY.scorecards,
      ]);
    },
  );

  it('counts what the projects carry: a spreadsheet brings back no PRISM card, risk or trial', async () => {
    const user = userEvent.setup({ applyAccept: false });
    useStore.setState({ prismProjects: materials.projects });
    await user.upload(FILE_INPUTS.find(({ name }) => name === 'Import CSV')!.input(), new File(['name\nNinth project\n'], 'ninth.csv', { type: 'text/csv' }));
    const dialog = await screen.findByRole('alertdialog');
    const counts = (label: string) =>
      within(within(dialog).getByRole('row', { name: new RegExp(`^${label}`) })).getAllByRole('cell').map((cell) => Number(cell.textContent));
    const cards = materials.projects.flatMap((p) => p.prismEvaluations.flatMap((e) => e.raterScores)).length;
    expect(cards).toBeGreaterThan(0);
    expect(counts('PRISM scorecards')).toEqual([cards, 0]);
    expect(counts('Risks')).toEqual([materials.projects.flatMap((p) => p.risks ?? []).length, 0]);
    expect(counts('Assumptions')).toEqual([materials.projects.flatMap((p) => p.assumptions ?? []).length, 0]);
    expect(counts('Assumptions')[0]).toBeGreaterThan(0);
    expect(counts('Customer trials')[1]).toBe(0);
    expect(counts('Customer trials')[0]).toBeGreaterThan(0);
  });

  it('Export JSON, then Clear All, then Import JSON gives back the same store', async () => {
    await replaceAll({
      projects: materials.projects,
      ideas: materials.ideas,
      portfolio: materials.portfolio,
      ...EVERY_OTHER_ENTITY,
    });
    await loadStore();
    await useStore.getState().setPortfolioRevenue(250_000_000);
    await useStore.getState().setGridlockThreshold(12);
    const shared = () => {
      const s = useStore.getState();
      return {
        projects: s.prismProjects,
        ideas: s.prismIdeas,
        portfolio: s.prismPortfolio,
        gateReviews: s.gateReviews,
        postLaunchReviews: s.postLaunchReviews,
        scenarios: s.scenarios,
        ...portfolioAnalytics(s.portfolioSettings),
      };
    };
    const before = shared();
    expect(before.gateReviews).toHaveLength(1);
    // As on a page that never showed them: export has to load these itself.
    useStore.setState({
      gateReviews: [],
      isGateReviewsHydrated: false,
      postLaunchReviews: [],
      isPostLaunchReviewsHydrated: false,
      scenarios: [],
      isScenariosHydrated: false,
    });
    const blobs: Blob[] = [];
    const { createObjectURL, revokeObjectURL } = URL;
    URL.createObjectURL = (blob: Blob) => {
      blobs.push(blob);
      return 'blob:export';
    };
    URL.revokeObjectURL = () => {};
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    onTestFinished(() => {
      Object.assign(URL, { createObjectURL, revokeObjectURL });
      click.mockRestore();
    });
    const user = userEvent.setup({ applyAccept: false });
    render(<DataManagementTab />);

    await user.click(screen.getByTestId('export-json-btn'));
    await waitFor(() => expect(blobs).toHaveLength(1));
    const backup = new File([await blobs[0]!.text()], 'backup.json', { type: 'application/json' });
    // Revenue and the gridlock threshold travel in the portfolio settings, not beside them.
    expect(JSON.parse(await backup.text())).not.toHaveProperty('analytics');

    await user.click(screen.getByTestId('clear-all-btn'));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Yes, clear everything' }));
    await waitFor(() => expect(useStore.getState().prismProjects).toHaveLength(0));
    // A change after the backup, so the import has to bring the file's back.
    await useStore.getState().setPortfolioRevenue(1);

    await user.upload(screen.getByTestId('import-file-input'), backup);
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Replace all data' }));

    await waitFor(() => expect(shared()).toEqual(before));
  });

  it.each([
    { name: 'Start Fresh', confirm: 'Start fresh' },
    { name: 'Clear All', confirm: 'Yes, clear everything' },
  ])('$name drops the objectives, and the sample company\'s settings with its projects', async ({ name, confirm }) => {
    expect(useStore.getState().objectives).toHaveLength(4);
    expect(useStore.getState().portfolioSettings.gateTemplates?.['4']?.mustMeet.join()).toContain('food contact');
    const user = userEvent.setup({ applyAccept: false });

    await ACTIONS.find((action) => action.name === name)!.open(user);
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(/^The sample company's settings go too/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: confirm }));

    await waitFor(() => expect(useStore.getState().objectives).toEqual([]));
    expect(useStore.getState().portfolioSettings).toEqual(DEFAULT_PORTFOLIO_SETTINGS);
    expect(await localStorageDAL.objectives.list()).toEqual([]);
  });

  it('Clear All keeps the settings of a portfolio of their own', async () => {
    await replaceAll({ ...EVERY_OTHER_ENTITY, projects: materials.projects, ideas: [], portfolio: { ...materials.portfolio, id: 'my-portfolio' } });
    await loadStore();
    const own = useStore.getState().portfolioSettings;
    const user = userEvent.setup({ applyAccept: false });

    await ACTIONS.find((action) => action.name === 'Clear All')!.open(user);
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).queryByText(/sample company/)).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'Yes, clear everything' }));

    await waitFor(() => expect(useStore.getState().prismProjects).toEqual([]));
    expect(useStore.getState().portfolioSettings).toEqual(own);
  });

  it.each([
    { from: 'Settings', input: () => FILE_INPUTS.find((file) => file.name === 'Import CSV')!.input() },
    {
      from: 'the banner',
      input: () => {
        const { container } = render(<DemoDataBanner />);
        const input = container.querySelector<HTMLInputElement>('input[type="file"]');
        if (!input) throw new Error('the banner has no file input');
        return input;
      },
    },
  ])('Import CSV from $from starts a portfolio of its own over sample data, without the sample company\'s objectives', async ({ input }) => {
    const [sample] = useStore.getState().objectives;
    await useStore.getState().addObjective({ ...sample!, id: 'my-objective', title: 'My own' });
    const user = userEvent.setup({ applyAccept: false });

    await user.upload(input(), CSV_FILE);
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Replace all data' }));

    await waitFor(() => expect(useStore.getState().prismProjects.map((p) => p.id)).not.toContain(PROJECT_ID));
    const { objectives, prismPortfolio, prismProjects } = useStore.getState();
    expect(prismPortfolio?.id).toBe('portfolio-default');
    expect(objectives.map(({ id, portfolioId }) => [id, portfolioId])).toEqual([['my-objective', 'portfolio-default']]);
    expect(new Set(prismProjects.map((project) => project.portfolioId))).toEqual(new Set(['portfolio-default']));
  });

  it('Import CSV over a portfolio of their own keeps its objectives, under the portfolio id the new projects carry', async () => {
    await replaceAll({
      projects: materials.projects,
      ideas: [],
      portfolio: { ...materials.portfolio, id: 'my-portfolio' },
      gateReviews: [],
      postLaunchReviews: [],
      scenarios: [],
      objectives: materials.objectives.map((objective) => ({ ...objective, portfolioId: 'my-portfolio' })),
      scorecards: EVERY_OTHER_ENTITY.scorecards,
    });
    await loadStore();
    const input = () => FILE_INPUTS.find((file) => file.name === 'Import CSV')!.input();
    const before = useStore.getState().objectives;
    expect(before).toHaveLength(4);
    const user = userEvent.setup({ applyAccept: false });

    await user.upload(input(), CSV_FILE);
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Replace all data' }));

    await waitFor(() => expect(useStore.getState().prismProjects.map((p) => p.id)).not.toContain(PROJECT_ID));
    const { objectives, prismPortfolio, prismProjects, scorecards } = useStore.getState();
    expect(objectives).toEqual(before);
    // The scorecards belonged to the projects the file replaced.
    expect(scorecards).toEqual([]);
    expect(prismPortfolio?.id).toBe(before[0]!.portfolioId);
    expect(new Set(prismProjects.map((project) => project.portfolioId))).toEqual(new Set([prismPortfolio?.id]));
  });

  it('after Start Fresh the strip offers sample data and a first project', async () => {
    const user = userEvent.setup();
    await ACTIONS.find((action) => action.name === 'Start Fresh')!.open(user);
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Start fresh' }));

    const strip = await screen.findByRole('status');
    expect(await within(strip).findByText('No projects yet.')).toBeInTheDocument();
    expect(within(strip).getByRole('button', { name: 'Load Sample Data' })).toBeInTheDocument();
    expect(within(strip).getByRole('button', { name: 'Add Project' })).toBeInTheDocument();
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

describe('a copy of what was replaced', () => {
  const projectIds = () => useStore.getState().prismProjects.map((project) => project.id);

  beforeEach(async () => {
    window.localStorage.clear();
    resetStorageFailuresForTests();
    deletePreviousData();
    setDAL(localStorageDAL);
    useStore.setState({ loadFailures: [] });
    await replaceAll({ ...EVERY_OTHER_ENTITY, projects: materials.projects, ideas: materials.ideas, portfolio: materials.portfolio });
    window.localStorage.setItem('prismos-reviewer-name', 'Dana');
    await loadStore();
  });

  it.each(ACTIONS)('$name offers Undo, which brings everything back', async ({ name, open }) => {
    const success = vi.spyOn(toast, 'success');
    onTestFinished(() => success.mockRestore());
    const before = useStore.getState();
    const user = userEvent.setup({ applyAccept: false });
    await open(user);
    // Projects of the same ids come back from the JSON file: what changes hands is the reviews.
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: /^(Replace|Start|Yes)/ }));
    await waitFor(() => expect(success).toHaveBeenCalled());
    expect(useStore.getState().scenarios, name).toEqual([]);

    const options = success.mock.calls[0]![1] as { action: { label: string; onClick: () => void } };
    expect(options.action.label).toBe('Undo');
    options.action.onClick();

    await waitFor(() => expect(useStore.getState().scenarios).toEqual(before.scenarios));
    const after = useStore.getState();
    expect(after.prismProjects).toEqual(before.prismProjects);
    expect([after.prismIdeas, after.gateReviews, after.postLaunchReviews, after.objectives, after.scorecards]).toEqual([
      before.prismIdeas,
      before.gateReviews,
      before.postLaunchReviews,
      before.objectives,
      before.scorecards,
    ]);
    expect(window.localStorage.getItem('prismos-reviewer-name')).toBe('Dana');
  });

  // In a team, Undo removed the project a colleague had added since, and said only what came back.
  it('undoes nothing once someone has changed the data since, and Settings lists what would go', async () => {
    const [success, error] = [vi.spyOn(toast, 'success'), vi.spyOn(toast, 'error')];
    onTestFinished(() => {
      success.mockRestore();
      error.mockRestore();
    });
    const user = userEvent.setup();
    render(<DataManagementTab />);
    await user.click(screen.getByTestId('clear-all-btn'));
    await user.click(screen.getByRole('button', { name: 'Yes, clear everything' }));
    await waitFor(() => expect(success).toHaveBeenCalled());
    const theirs = { ...materials.projects[0]!, id: 'theirs', name: 'Added since' };
    await localStorageDAL.projects.create(theirs);

    const { action } = success.mock.calls[0]![1] as unknown as { action: { onClick: () => void } };
    action.onClick();

    await waitFor(() => expect(error).toHaveBeenCalledWith(expect.stringMatching(/^Nothing was undone: the data has changed since\./)));
    expect(projectIds()).toEqual(['theirs']);
    await user.click(screen.getByRole('button', { name: 'Put Back' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByRole('row', { name: /^Projects/ })).toHaveTextContent(`Projects1${materials.projects.length}`);
  });

  it('Settings offers it until the next replace, through the same dialog, and can delete it', async () => {
    const before = projectIds();
    const user = userEvent.setup();
    render(<DataManagementTab />);
    expect(screen.queryByRole('heading', { name: 'Previous Data' })).not.toBeInTheDocument();

    await user.click(screen.getByTestId('clear-all-btn'));
    await user.click(screen.getByRole('button', { name: 'Yes, clear everything' }));
    const card = (await screen.findByRole('heading', { name: 'Previous Data' })).closest<HTMLElement>('[class*="border"]')!;
    expect(screen.getByText(/^11 projects, replaced by Clear All Data on /)).toBeInTheDocument();
    expect(await axe(card)).toHaveNoViolations();

    await user.click(screen.getByRole('button', { name: 'Put Back' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Put back the data from before Clear All Data?' });
    await user.click(within(dialog).getByRole('button', { name: 'Put it back' }));
    await waitFor(() => expect(projectIds()).toEqual(before));

    // The undone replace is itself the previous data now.
    expect(await screen.findByText(/^0 projects, replaced by Undo on /)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete Copy' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete Copy' }));
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Previous Data' })).not.toBeInTheDocument());
    expect(window.localStorage.getItem('prismos-previous-data')).toBeNull();
    expect(projectIds()).toEqual(before);
  });

  it('in DB mode, a copy the tab has no room for says that a reload deletes it', async () => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    const original = Storage.prototype.setItem;
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (this === window.sessionStorage) throw new DOMException('Quota exceeded', 'QuotaExceededError');
      original.call(this, key, value);
    });
    onTestFinished(() => {
      setItem.mockRestore();
      deletePreviousData();
      vi.unstubAllEnvs();
    });
    await replaceAll({ ...EVERY_OTHER_ENTITY, projects: materials.projects, ideas: [], portfolio: materials.portfolio }, { replacedBy: 'big.json' });
    render(<DataManagementTab />);
    expect(screen.getByText(/^11 projects, replaced by big\.json on .+\. Reloading this page deletes the copy\.$/)).toBeInTheDocument();
  });

  it('without room for one, says so before the replace and offers the export; the replace then keeps none', async () => {
    // Leave 1,000 of jsdom's 5,000,000 characters: an empty portfolio fits in the data's place, but not beside a copy of it.
    const filler = 'someone-elses-data';
    const used = Object.keys(window.localStorage).reduce((sum, key) => sum + key.length + window.localStorage.getItem(key)!.length, 0);
    window.localStorage.setItem(filler, 'x'.repeat(5_000_000 - used - filler.length - 1_000));
    onTestFinished(() => window.localStorage.removeItem(filler));
    const user = userEvent.setup();
    render(<DataManagementTab />);

    await user.click(screen.getByTestId('clear-all-btn'));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(/no room to keep a copy of the current data, so this cannot be undone/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Export JSON' })).toBeInTheDocument();
    expect(await axe(dialog)).toHaveNoViolations();

    await user.click(within(dialog).getByRole('button', { name: 'Yes, clear everything' }));
    await waitFor(() => expect(projectIds()).toEqual([]));
    expect(getPreviousDataInfo()).toBeNull();
  });
});

describe('while part of the data could not be read', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    resetStorageFailuresForTests();
    deletePreviousData();
    setDAL(localStorageDAL);
    useStore.setState({ loadFailures: [] });
    await replaceAll({ ...EVERY_OTHER_ENTITY, projects: materials.projects, ideas: materials.ideas, portfolio: materials.portfolio });
    await loadStore();
    vi.mocked(replaceAll).mockClear();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    onTestFinished(() => {
      useStore.setState({ loadFailures: [] });
      vi.restoreAllMocks();
    });
  });

  const LOADED = 'Scenarios could not be loaded. Try again first.';

  it.each(ACTIONS)('$name refuses, with the reason and no way to confirm', async ({ open }) => {
    useStore.setState({ loadFailures: ['scenarios'] });
    vi.spyOn(localStorageDAL.scenarios, 'list').mockRejectedValue(new Error('storage unreadable'));
    const before = storedKeys();
    const user = userEvent.setup({ applyAccept: false });

    await open(user);

    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(LOADED)).toBeInTheDocument();
    expect(within(dialog).getAllByRole('button').map((button) => button.textContent)).toEqual(['Close']);
    expect(await axe(dialog)).toHaveNoViolations();
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(replaceAll).not.toHaveBeenCalled();
    expect(storedKeys()).toEqual(before);
  });

  it('Load Sample Data over an empty list refuses too, with nothing to say yes to', async () => {
    useStore.setState({
      prismProjects: [], prismIdeas: [], gateReviews: [], postLaunchReviews: [], scenarios: [], objectives: [], scorecards: [],
      loadFailures: ['projects'],
    });
    vi.spyOn(localStorageDAL.projects, 'list').mockRejectedValue(new Error('storage unreadable'));
    const user = userEvent.setup();
    render(<ExploreDemoData />);

    await user.click(screen.getByRole('button', { name: 'Load Sample Data' }));

    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Projects could not be loaded. Try again first.')).toBeInTheDocument();
    expect(within(dialog).getAllByRole('button').map((button) => button.textContent)).toEqual(['Close']);
    expect(replaceAll).not.toHaveBeenCalled();
  });

  it.each(['export-json-btn', 'export-csv-btn'])('%s exports nothing, and says why', async (button) => {
    const [error, success] = [vi.spyOn(toast, 'error'), vi.spyOn(toast, 'success')];
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    useStore.setState({ loadFailures: ['scenarios'] });
    const user = userEvent.setup();
    render(<DataManagementTab />);

    await user.click(screen.getByTestId(button));

    await waitFor(() => expect(error).toHaveBeenCalledWith(`Nothing was exported. ${LOADED}`));
    expect(success).not.toHaveBeenCalled();
    expect(click).not.toHaveBeenCalled();
  });

  it('a stored list with one unreadable record counts too', async () => {
    const error = vi.spyOn(toast, 'error');
    window.localStorage.setItem('prismos-gate-reviews', JSON.stringify([...EVERY_OTHER_ENTITY.gateReviews, { id: 'half' }]));
    await useStore.getState().loadGateReviews();
    const user = userEvent.setup();
    render(<DataManagementTab />);

    await user.click(screen.getByTestId('export-json-btn'));

    await waitFor(() =>
      expect(error).toHaveBeenCalledWith('Nothing was exported. Saved gate reviews could not be read. Download or reset them first.'),
    );
  });
});

describe('what an import dialog lists', () => {
  const template = fs.readFileSync(path.resolve(process.cwd(), 'public/pippin-import-template.csv'), 'utf-8');
  const csv = (change: (text: string) => string) => new File([change(template)], 'projects.csv', { type: 'text/csv' });

  beforeEach(async () => {
    window.localStorage.clear();
    resetStorageFailuresForTests();
    setDAL(localStorageDAL);
    useStore.setState({ loadFailures: [] });
    await replaceAll({ ...EVERY_OTHER_ENTITY, projects: materials.projects, ideas: materials.ideas, portfolio: materials.portfolio });
    await loadStore();
    vi.mocked(replaceAll).mockClear();
  });

  it.each(FILE_INPUTS.filter(({ name }) => name !== 'Import JSON'))('$name lists every cell to fix, and imports nothing', async ({ input }) => {
    const user = userEvent.setup({ applyAccept: false });
    await user.upload(input(), csv((text) => text.replace(',5000000,', ',$5M,').replace('development,3', 'Doing,3')));

    const dialog = await screen.findByRole('alertdialog', { name: 'projects.csv was not imported' });
    const cells = within(within(dialog).getByRole('region', { name: 'Cells to fix' }))
      .getAllByRole('row')
      .map((row) => [...row.children].map((cell) => cell.textContent));
    expect(cells).toEqual([
      ['Row', 'Project', 'Column', 'Problem'],
      ['2', 'Example Project Alpha', 'payoff_pv', '“$5M” is not an amount.'],
      ['3', 'Example Project Beta', 'stage', expect.stringContaining('“Doing” is not one of discovery, scoping')],
    ]);
    expect(await axe(dialog)).toHaveNoViolations();
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(replaceAll).not.toHaveBeenCalled();
  });

  it('names the projects a file brings and the rows it skips', async () => {
    const user = userEvent.setup({ applyAccept: false });
    render(<DataManagementTab />);
    await user.upload(screen.getByTestId('import-csv-file-input'), csv((text) => text.replace('Example Project Beta', '')));

    const dialog = await screen.findByRole('alertdialog');
    expect(within(within(dialog).getByRole('region', { name: 'Projects in the file' })).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Example Project Alpha',
    ]);
    expect(within(dialog).getByRole('region', { name: 'Changes to the file' })).toHaveTextContent('Row 3 has no name, so it is skipped.');
    expect(await axe(dialog)).toHaveNoViolations();
  });

  it('a JSON file that cannot be imported says which record stops it', async () => {
    const error = vi.spyOn(toast, 'error');
    onTestFinished(() => error.mockRestore());
    const file = JSON.parse(await JSON_FILE.text());
    file.projects[1].createdAt = 'yesterday';
    const user = userEvent.setup({ applyAccept: false });
    render(<DataManagementTab />);

    await user.upload(screen.getByTestId('import-file-input'), new File([JSON.stringify(file)], 'backup.json'));

    await waitFor(() =>
      expect(error).toHaveBeenCalledWith(`backup.json was not imported: project “${file.projects[1].name}”: createdAt is not a date.`),
    );
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});

describe('a replace that fails', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    resetStorageFailuresForTests();
    setDAL(localStorageDAL);
    useStore.setState({ loadFailures: [] });
    await replaceAll({ ...EVERY_OTHER_ENTITY, projects: materials.projects, ideas: materials.ideas, portfolio: materials.portfolio });
    await loadStore();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    onTestFinished(() => void vi.restoreAllMocks());
  });

  const request = (change: object): ReplaceAllRequest => ({
    title: 'Replace all data?', confirmLabel: 'Replace', source: 'a.json', done: 'Imported', failed: 'Import failed.',
    snapshot: { projects: materials.projects, ideas: [], portfolio: materials.portfolio, gateReviews: [], postLaunchReviews: [], scenarios: [], ...change },
  });

  it.each([
    ['a review of no project', { gateReviews: [{ ...EVERY_OTHER_ENTITY.gateReviews[0], projectId: 'deleted' }] }, 'Import failed. Gate review “gr-1” belongs to a project that is not there.'],
    ['a scorecard twice', { scorecards: [EVERY_OTHER_ENTITY.scorecards[0], { ...EVERY_OTHER_ENTITY.scorecards[0], id: 'sc-2' }] }, 'Import failed. Scorecard “sc-2” is a second one for its project, kind and gate.'],
    ['a field that is not valid', { ideas: [{ ...materials.ideas[0], title: '' }] }, 'Import failed. Idea “”: title is not valid.'],
  ])('names the record: %s', async (_what, change, message) => {
    const error = vi.spyOn(toast, 'error');
    const before = storedKeys();

    expect(await applyReplaceAll(request(change))).toBe(false);

    expect(error).toHaveBeenCalledExactlyOnceWith(message);
    expect(storedKeys()).toEqual(before);
  });

  it('says that the browser has no room, that a colleague was faster, and when the server refuses it', async () => {
    const error = vi.spyOn(toast, 'error');
    const failing = (reason: unknown) => setDAL({ ...localStorageDAL, replaceAll: vi.fn().mockRejectedValue(reason) });
    failing(new StorageFullError(false, null));
    await applyReplaceAll(request({}));
    failing(new DalHttpError('DAL API error 409', 409));
    await applyReplaceAll(request({}));
    failing(new DalHttpError('DAL API error 413', 413));
    await applyReplaceAll(request({}));

    expect(error.mock.calls).toEqual([
      ["Import failed. This browser's storage has no room for it."],
      ['Import failed. Someone changed the data meanwhile. Try again.'],
      ['Import failed. The server refused it (error 413).'],
    ]);
  });
});

describe('Export JSON in team mode', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    resetStorageFailuresForTests();
    setDAL(localStorageDAL);
    useStore.setState({ loadFailures: [] });
    await replaceAll({ ...EVERY_OTHER_ENTITY, projects: materials.projects, ideas: materials.ideas, portfolio: materials.portfolio });
    await loadStore();
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    onTestFinished(() => void vi.unstubAllEnvs());
  });

  // The file held what the page had loaded, under the time of the export.
  it('holds what a colleague saved after this page loaded', async () => {
    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((blob: Blob) => { blobs.push(blob); return 'blob:x'; });
    URL.revokeObjectURL = vi.fn();
    const [first, ...rest] = materials.projects;
    window.localStorage.setItem('prismos-prism-projects', JSON.stringify([{ ...first!, name: 'Renamed by a colleague', updatedAt: '2027-01-01T00:00:00.000Z' }, ...rest]));

    expect(await exportPortfolio()).toBe(true);

    expect(JSON.parse(await blobs[0]!.text()).projects[0].name).toBe('Renamed by a colleague');
  });

  it('is refused while the server cannot read a record, and the banner says how many', async () => {
    const error = vi.spyOn(toast, 'error').mockReturnValue('');
    render(<StorageErrorBanner />);
    act(() => noteUnreadRecords('projects', 1, 13));
    onTestFinished(() => act(() => noteUnreadRecords('projects', 0, 13)));

    expect(screen.getByRole('alert')).toHaveTextContent('1 of 13 saved projects could not be read. The server’s log names what is wrong.');
    expect(await exportPortfolio()).toBe(false);
    expect(error).toHaveBeenCalledWith("Nothing was exported. Some saved projects could not be read. The server's log names what is wrong.");
    error.mockRestore();
  });
});

describe('Load Sample Data', () => {
  const empty = {
    projects: [],
    ideas: [],
    portfolio: { ...materials.portfolio, id: 'my-portfolio', name: 'Mine' },
    gateReviews: [],
    postLaunchReviews: [],
    scenarios: [],
  };

  function renderButton() {
    render(<ExploreDemoData />);
  }

  beforeEach(() => {
    window.localStorage.clear();
    vi.mocked(replaceAll).mockClear();
    setDAL(localStorageDAL);
  });

  it('loads the demo at once when there is nothing to lose', async () => {
    await replaceAll(empty);
    await loadStore();
    vi.mocked(replaceAll).mockClear();
    const user = userEvent.setup();
    renderButton();

    await user.click(screen.getByRole('button', { name: 'Load Sample Data' }));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    await waitFor(() => expect(useStore.getState().prismProjects).toHaveLength(materials.projects.length));
    expect(useStore.getState().prismPortfolio?.id).toBe(materials.portfolio.id);
  });

  it('asks first when other data would be replaced', async () => {
    await replaceAll({ ...empty, ideas: materials.ideas.slice(0, 1) });
    await loadStore();
    vi.mocked(replaceAll).mockClear();
    const before = storedKeys();
    const user = userEvent.setup();
    renderButton();

    await user.click(screen.getByRole('button', { name: 'Load Sample Data' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByRole('heading', { name: 'Replace all data with Specialty Materials?' })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(replaceAll).not.toHaveBeenCalled();
    expect(storedKeys()).toEqual(before);
  });

  it('asks first when the only data is a scenario the dashboard has not loaded', async () => {
    await replaceAll({ ...empty, scenarios: EVERY_OTHER_ENTITY.scenarios });
    const state = useStore.getState();
    await state.loadPrismData();
    useStore.setState({
      gateReviews: [],
      postLaunchReviews: [],
      scenarios: [],
      isGateReviewsHydrated: false,
      isPostLaunchReviewsHydrated: false,
      isScenariosHydrated: false,
    });
    vi.mocked(replaceAll).mockClear();
    const user = userEvent.setup();
    renderButton();

    await user.click(screen.getByRole('button', { name: 'Load Sample Data' }));

    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(replaceAll).not.toHaveBeenCalled();
  });

  // A scorecard needs its project, so objectives are the one kind that can stand alone.
  it('asks first when the only data is an objective', async () => {
    await replaceAll({ ...empty, objectives: EVERY_OTHER_ENTITY.objectives });
    await loadStore();
    vi.mocked(replaceAll).mockClear();
    const user = userEvent.setup();
    renderButton();

    await user.click(screen.getByRole('button', { name: 'Load Sample Data' }));

    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(replaceAll).not.toHaveBeenCalled();
  });

  it('asks first when an earlier load failed and left a stored review out of the store', async () => {
    await replaceAll(empty);
    window.localStorage.setItem('prismos-gate-reviews', JSON.stringify(EVERY_OTHER_ENTITY.gateReviews));
    await loadStore();
    // A failed load leaves the list empty and marked loaded.
    useStore.setState({ gateReviews: [], isGateReviewsHydrated: true });
    vi.mocked(replaceAll).mockClear();
    const user = userEvent.setup();
    renderButton();

    await user.click(screen.getByRole('button', { name: 'Load Sample Data' }));

    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(replaceAll).not.toHaveBeenCalled();
  });

  it('asks first when it cannot read what is stored', async () => {
    await replaceAll(empty);
    await loadStore();
    vi.mocked(replaceAll).mockClear();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const list = vi.spyOn(localStorageDAL.scenarios, 'list').mockRejectedValue(new Error('storage unreadable'));
    onTestFinished(() => list.mockRestore());
    const user = userEvent.setup();
    renderButton();

    await user.click(screen.getByRole('button', { name: 'Load Sample Data' }));

    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(replaceAll).not.toHaveBeenCalled();
  });

  it('keeps an edit still being saved', async () => {
    await replaceAll({ ...EVERY_OTHER_ENTITY, projects: materials.projects, ideas: materials.ideas, portfolio: materials.portfolio });
    await loadStore();
    vi.mocked(replaceAll).mockClear();
    const { update } = localStorageDAL.gateReviews;
    const slow = vi.spyOn(localStorageDAL.gateReviews, 'update').mockImplementation(async (...edit) => {
      await new Promise((resolve) => setTimeout(resolve, 50));
      return update(...edit);
    });
    onTestFinished(() => slow.mockRestore());
    void useStore.getState().updateGateReview('gr-1', { minutesSummary: 'Being saved' });
    const user = userEvent.setup();
    renderButton();

    await user.click(screen.getByRole('button', { name: 'Load Sample Data' }));

    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(useStore.getState().gateReviews).toMatchObject([{ id: 'gr-1', minutesSummary: 'Being saved' }]);
    expect(replaceAll).not.toHaveBeenCalled();
  });
});
