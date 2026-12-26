import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataAccessLayer } from '@/composition/data/dal';
import { localStorageDAL, watchSharedData } from '@/composition/data/dal-client';
import { DalHttpError } from '@/composition/data/dal-http-error';
import { DATA_FORMAT } from '@/composition/data/data-format';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { useStore } from '@/composition/store';
import { setDAL } from '@/composition/store/dal-provider';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { seedStore } from '@/composition/testing/seed-store';
import { FinancialModelingView } from '@/modules/financials/ui/FinancialModelingView';
import { GateMonitorCard } from '@/modules/gates/ui/GateMonitor';
import { GateReviewsSection } from '@/modules/gates/ui/GateReviewsSection';
import { PostLaunchReviewForm } from '@/modules/gates/ui/PostLaunchReviewForm';
import { PostLaunchReviews } from '@/modules/gates/ui/PostLaunchReviews';
import { IdeaReviewDialog } from '@/modules/ideas/ui/IdeaReviewDialog';
import { SubmitIdeaModal } from '@/modules/ideas/ui/SubmitIdeaModal';
import { AddPrismProjectModal } from '@/modules/projects/ui/AddPrismProjectModal';
import { ProjectBand } from '@/modules/projects/ui/project-page/ProjectBand';
import { RiskRegisterCard } from '@/modules/projects/ui/risks/RiskRegisterCard';
import { calculateAllPrism, DEFAULT_PS_MODEL, PRISM_CRITERIA } from '@/modules/prism/model';
import { PrismScoringView } from '@/modules/prism/ui/PrismScoringView';
import { ProjectCanvas } from '@/modules/prism/ui/ProjectCanvas';
import { flushQueuedPrismProjectWrites } from '@/modules/projects/state';
import { ScenarioPageContent } from '@/modules/scenarios/ui/ScenarioPageContent';
import { ObjectiveDialog } from '@/modules/strategy/ui/ObjectiveDialog';
import { DATA_FORMAT_KEY, GATE_DRAFTS_KEY } from '@/platform/storage/client-storage';

const { toast, push } = vi.hoisted(() => ({ toast: { success: vi.fn(), error: vi.fn() }, push: vi.fn() }));
vi.mock('sonner', () => ({ toast }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/modules/scenarios/ui/OptimizerCompareCard', () => ({ OptimizerCompareCard: () => null }));

const [demo] = DEMO_SETS;
/** Every PRISM sub-factor scored 8. */
const fullCard = (raterId: string) => ({
  raterId,
  criterionScores: PRISM_CRITERIA.map(({ id, subFactors }) => ({ criterionId: id, subFactorScores: subFactors.map((sf) => ({ subFactorId: sf.id, score: 8 })) })),
});
const PANEL = {
  raters: [{ id: 'ana', name: 'Ana', type: 'human' as const }, { id: 'ben', name: 'Ben', type: 'human' as const }],
  raterScores: [fullCard('ana'), fullCard('ben')],
};
// Scored, with a cash flow: its next step is the gate decision. A gate date gone by puts it on the dashboard's list.
const BASE = makeProject({ id: 'p1', name: 'Alpha', stage: 'development', gateNumber: 3, nextGateDate: '2026-01-15' });
const PROJECT = {
  ...BASE,
  financials: { ...BASE.financials, cashFlows: [{ year: 1, amount: 8_000_000 }] },
  prismEvaluations: [{
    ...PANEL, id: 'e1', projectId: 'p1', name: 'Gate 4', mode: 'group' as const, calculations: calculateAllPrism(PANEL, DEFAULT_PS_MODEL),
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
  }],
};
const IDEA = { ...demo.ideas[0]!, id: 'i1', title: 'An idea', status: 'submitted' as const };
const SCENARIO = { id: 's1', name: 'Base case', includedProjectIds: ['p1'], createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' };

const LAUNCH_REVIEW = {
  id: 'plr-1', projectId: 'p1', reviewType: 'initial' as const, metFinancialObjectives: true, reviewedBy: 'Dana', reviewedAt: '2026-12-01',
  createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z',
};

/** The localStorage DAL whose writes of one kind are all refused. */
function refusing(kind: 'projects' | 'ideas' | 'scenarios' | 'objectives' | 'gateReviews' | 'postLaunchReviews'): DataAccessLayer {
  const refuse = vi.fn().mockRejectedValue(new DalHttpError('DAL API error 500', 500));
  return { ...localStorageDAL, [kind]: { ...localStorageDAL[kind], create: refuse, update: refuse, delete: refuse, record: refuse } };
}

/** Fills a field in one step: what is typed key by key is the forms' own tests' business. */
function type(label: string | RegExp, text: string): void {
  fireEvent.change(screen.getByLabelText(label), { target: { value: text } });
}

interface Case {
  what: string;
  kind: Parameters<typeof refusing>[0];
  act: (user: UserEvent) => Promise<void>;
  /** What the user typed or chose, still there to try again. */
  kept: () => void;
  /** The one key the refused act may leave written: the promotion claims its idea first, then gives it back. */
  gaveBack?: string;
}

const noop = () => {};

/** Kills the project in the open review. */
async function recordKill(user: UserEvent): Promise<void> {
  await user.click(screen.getByRole('radio', { name: 'Kill' }));
  await user.click(screen.getByRole('radio', { name: 'Market' }));
  type(/^Rationale/, 'The market is gone, on every estimate we have.');
  await user.click(screen.getByRole('button', { name: 'Record Review' }));
}

function reviewKept(): void {
  expect(screen.getByLabelText(/^Rationale/)).toHaveValue('The market is gone, on every estimate we have.');
  expect(screen.getByRole('button', { name: 'Record Review' })).toBeEnabled();
  expect(screen.getByRole('dialog', { name: 'Gate 4 Review' })).toBeInTheDocument();
}

/** The project page's band, on the project the store holds. */
function Band() {
  const project = useStore((state) => state.prismProjects[0]);
  return project ? <ProjectBand project={project} onEdit={noop} onPostLaunchReview={noop} /> : null;
}

/** The dashboard's card, on the projects the store holds. */
function Dashboard() {
  return <GateMonitorCard projects={useStore((state) => state.prismProjects)} />;
}

const CASES: Case[] = [
  {
    what: 'a new idea',
    kind: 'ideas',
    act: async (user) => {
      render(<SubmitIdeaModal open onOpenChange={noop} />);
      type(/^Title/, 'My idea');
      type(/^Description/, 'Worth a look');
      type(/^Submitted By/, 'Dana');
      await user.click(screen.getByRole('button', { name: /^Submit/ }));
    },
    kept: () => expect(screen.getByLabelText(/^Title/)).toHaveValue('My idea'),
  },
  {
    what: 'an idea review',
    kind: 'ideas',
    act: async (user) => {
      render(<IdeaReviewDialog idea={IDEA} open onOpenChange={noop} onCloseAutoFocus={noop} />);
      type(/^Title/, 'A better title');
      await user.click(screen.getByRole('button', { name: 'Save Draft' }));
    },
    kept: () => expect(screen.getByLabelText(/^Title/)).toHaveValue('A better title'),
  },
  {
    what: 'an idea promoted to a project',
    kind: 'projects',
    act: async (user) => {
      render(<IdeaReviewDialog idea={IDEA} open onOpenChange={noop} onCloseAutoFocus={noop} />);
      await user.click(screen.getByRole('button', { name: /^Promote/ }));
    },
    kept: () => {
      expect(useStore.getState().prismIdeas[0]).toMatchObject({ status: 'submitted' });
      expect(useStore.getState().prismIdeas[0]).not.toHaveProperty('promotedToProjectId');
    },
    gaveBack: 'prismos-prism-ideas',
  },
  {
    what: 'a new project',
    kind: 'projects',
    act: async (user) => {
      render(<AddPrismProjectModal open onOpenChange={noop} trigger={<button type="button">Add</button>} />);
      type(/^Project Name/, 'New project');
      type(/^Description/, 'What it is');
      type(/^Sponsor/, 'Ana');
      type(/^Project Lead/, 'Ben');
      await user.click(screen.getByRole('button', { name: 'Add Project' }));
    },
    kept: () => expect(screen.getByLabelText(/^Project Name/)).toHaveValue('New project'),
  },
  {
    what: 'a new objective',
    kind: 'objectives',
    act: async (user) => {
      render(<ObjectiveDialog trigger={<button type="button">Add</button>} />);
      await user.click(screen.getByRole('button', { name: 'Add' }));
      type(/^Title/, 'Grow');
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add Objective' }));
    },
    kept: () => expect(screen.getByLabelText(/^Title/)).toHaveValue('Grow'),
  },
  {
    what: 'a new scenario',
    kind: 'scenarios',
    act: async (user) => {
      render(<ScenarioPageContent />);
      type('Scenario name', 'Budget cut');
      await user.click(screen.getByRole('button', { name: 'Save' }));
    },
    kept: () => expect(screen.getByLabelText('Scenario name')).toHaveValue('Budget cut'),
  },
  {
    what: 'a gate decision',
    kind: 'gateReviews',
    act: async (user) => {
      render(<GateReviewsSection projectId="p1" gateNumber={3} />);
      await user.click(screen.getByRole('button', { name: 'New Review' }));
      await recordKill(user);
    },
    kept: reviewKept,
  },
  {
    what: 'a gate decision made on the dashboard',
    kind: 'gateReviews',
    act: async (user) => {
      render(<Dashboard />);
      await user.click(screen.getByRole('button', { name: 'Record decision for Alpha' }));
      await recordKill(user);
    },
    kept: reviewKept,
  },
  {
    what: "a gate decision made as the project's next step",
    kind: 'gateReviews',
    act: async (user) => {
      render(<Band />);
      await user.click(screen.getByRole('button', { name: 'Record the Gate 4 decision' }));
      await recordKill(user);
    },
    kept: reviewKept,
  },
  {
    what: 'a post-launch review',
    kind: 'postLaunchReviews',
    act: async (user) => {
      render(<PostLaunchReviewForm projectId="p1" open onOpenChange={noop} />);
      await user.click(screen.getByRole('radio', { name: 'Initial' }));
      await user.click(within(screen.getByRole('radiogroup', { name: /met financial objectives/i })).getByRole('radio', { name: 'Yes' }));
      type(/^Lessons Learned/, 'Sample earlier.');
      type(/^Reviewer Name/, 'Dana');
      await user.click(screen.getByRole('button', { name: 'Submit Review' }));
    },
    kept: () => {
      expect(screen.getByLabelText(/^Lessons Learned/)).toHaveValue('Sample earlier.');
      expect(screen.getByRole('button', { name: 'Submit Review' })).toBeEnabled();
    },
  },
  {
    what: 'removing a PRISM rater',
    kind: 'projects',
    act: async (user) => {
      render(<PrismScoringView projectId="p1" />);
      await user.click(screen.getByRole('button', { name: 'Remove Ana' }));
      await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Remove Rater' }));
    },
    kept: () => expect(useStore.getState().prismProjects[0]!.prismEvaluations[0]!.raters.map(({ id }) => id)).toEqual(['ana', 'ben']),
  },
  {
    what: 'deleting a post-launch review',
    kind: 'postLaunchReviews',
    act: async (user) => {
      render(<PostLaunchReviews projectId="p1" />);
      await user.click(screen.getByRole('button', { name: /^Delete the Initial review/ }));
      await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
    },
    kept: () => expect(useStore.getState().postLaunchReviews).toEqual([LAUNCH_REVIEW]),
  },
];

describe('a save that is refused', () => {
  beforeAll(() => {
    // Radix Select calls these, and jsdom lacks them.
    Element.prototype.hasPointerCapture = () => false;
    Element.prototype.releasePointerCapture = () => undefined;
    Element.prototype.scrollIntoView = () => undefined;
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    window.localStorage.clear();
    // As any save leaves it.
    window.localStorage.setItem(DATA_FORMAT_KEY, DATA_FORMAT);
    setDAL(localStorageDAL);
    seedStore({ prismProjects: [PROJECT], prismIdeas: [IDEA], scenarios: [SCENARIO], objectives: [], gateReviews: [], scorecards: [], postLaunchReviews: [LAUNCH_REVIEW] });
    await useStore.getState().loadPrismData();
    await useStore.getState().loadPostLaunchReviews();
    await useStore.getState().loadGateReviews();
    await useStore.getState().loadScenarios();
  });
  afterEach(() => vi.restoreAllMocks());

  it.each(CASES)('$what: says why once, never that it worked, and keeps what was entered', async ({ kind, act: perform, kept, gaveBack }) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const before = { ...window.localStorage };
    setDAL(refusing(kind));

    await perform(userEvent.setup());

    await waitFor(() => expect(toast.error).toHaveBeenCalledOnce());
    expect(toast.error.mock.calls[0]![0]).toMatch(/could not be (saved|deleted)/);
    expect(toast.success).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    // The gate review form also keeps its draft in the browser.
    const { [GATE_DRAFTS_KEY]: _draft, ...now } = { ...window.localStorage };
    expect(gaveBack ? { ...now, [gaveBack]: before[gaveBack] } : now).toEqual(before);
    await waitFor(kept);
  });

  it.each(CASES)('$what: one that is stored says so', async ({ act: perform }) => {
    await perform(userEvent.setup());

    await waitFor(() => expect(toast.success).toHaveBeenCalledOnce());
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('taking a promotion back is all or nothing: a refused delete leaves the idea its project', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();
    render(<IdeaReviewDialog idea={IDEA} open onOpenChange={noop} onCloseAutoFocus={noop} />);
    await user.click(screen.getByRole('button', { name: /^Promote/ }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledOnce());
    const [, { cancel }] = toast.success.mock.calls[0]! as [string, { cancel: { onClick: () => void } }];
    const { promotedToProjectId } = useStore.getState().prismIdeas[0]!;

    setDAL(refusing('projects'));
    await act(async () => cancel.onClick());
    await waitFor(() => expect(toast.error).toHaveBeenCalledOnce());
    expect(useStore.getState().prismProjects.map(({ id }) => id)).toContain(promotedToProjectId);
    expect(useStore.getState().prismIdeas[0]).toMatchObject({ status: 'promoted', promotedToProjectId });

    setDAL(localStorageDAL);
    await act(async () => cancel.onClick());
    await waitFor(() => expect(useStore.getState().prismIdeas[0]).toMatchObject({ status: 'submitted' }));
    expect(useStore.getState().prismProjects.map(({ id }) => id)).toEqual(['p1']);
  });

  it('a risk stays in its form until it is stored, and is then listed once', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();
    render(<RiskRegisterCard projectId="p1" />);
    const titles = () => useStore.getState().prismProjects[0]!.risks?.map(({ title }) => title) ?? [];
    const save = async (form: string, button: string) => user.click(within(screen.getByRole('form', { name: form })).getByRole('button', { name: button }));

    await user.click(screen.getByRole('button', { name: 'Add risk' }));
    type('Risk', 'Haze above spec');
    await user.click(screen.getByRole('combobox', { name: 'Category' }));
    await user.click(screen.getByRole('option', { name: 'Technical' }));
    await user.click(within(screen.getByRole('group', { name: 'Likelihood' })).getByRole('button', { name: 'High' }));
    await user.click(within(screen.getByRole('group', { name: 'Impact' })).getByRole('button', { name: 'High' }));
    setDAL(refusing('projects'));
    await save('Add risk', 'Add risk');
    await waitFor(() => expect(toast.error).toHaveBeenCalledOnce());
    expect(titles()).toEqual([]);
    expect(screen.getByLabelText('Risk')).toHaveValue('Haze above spec');

    setDAL(localStorageDAL);
    await save('Add risk', 'Add risk');
    await waitFor(() => expect(screen.queryByRole('form')).toBeNull());
    expect(titles()).toEqual(['Haze above spec']);

    await user.click(screen.getByRole('button', { name: 'Edit Haze above spec' }));
    type('Mitigation', 'Run a nucleator ladder');
    setDAL(refusing('projects'));
    await save('Edit Haze above spec', 'Save');
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(2));
    expect(useStore.getState().prismProjects[0]!.risks![0]).not.toHaveProperty('mitigation');
    expect(screen.getByLabelText('Mitigation')).toHaveValue('Run a nucleator ladder');
  });

  it('an assumption stays in its form until it is stored, and so does its answer', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();
    render(<RiskRegisterCard projectId="p1" />);
    const assumptions = () => useStore.getState().prismProjects[0]!.assumptions ?? [];
    await user.click(screen.getByRole('button', { name: 'Add assumption' }));
    type('Must be true', 'Converters pay the premium');
    setDAL(refusing('projects'));
    await user.click(within(screen.getByRole('form')).getByRole('button', { name: 'Add assumption' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledOnce());
    expect(assumptions()).toEqual([]);
    expect(screen.getByLabelText('Must be true')).toHaveValue('Converters pay the premium');

    setDAL(localStorageDAL);
    await user.click(within(screen.getByRole('form')).getByRole('button', { name: 'Add assumption' }));
    await waitFor(() => expect(screen.queryByRole('form')).toBeNull());
    expect(assumptions()).toMatchObject([{ text: 'Converters pay the premium', gate: 4 }]);

    await user.click(screen.getByRole('button', { name: 'Settle Converters pay the premium' }));
    await user.click(screen.getByRole('button', { name: 'Held up' }));
    type('What the test showed', '4 of 5 would');
    setDAL(refusing('projects'));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(2));
    expect(assumptions()[0]).not.toHaveProperty('result');
    expect(screen.getByLabelText('What the test showed')).toHaveValue('4 of 5 would');
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it("a premortem's reasons stay in its dialog until the risks are stored", async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();
    render(<RiskRegisterCard projectId="p1" />);
    const titles = () => useStore.getState().prismProjects[0]!.risks?.map(({ title }) => title) ?? [];
    await user.click(screen.getByRole('button', { name: 'Premortem' }));
    await screen.findByRole('dialog', { name: 'Premortem' });
    type(/^The project has failed/, 'The champion left');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    for (const rating of ['Likelihood', 'Impact']) {
      await user.click(within(screen.getByRole('group', { name: `${rating} of The champion left` })).getByRole('button', { name: 'High' }));
    }

    setDAL(refusing('projects'));
    await user.click(screen.getByRole('button', { name: 'Add 1 risk' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledOnce());
    expect(titles()).toEqual([]);
    expect(within(screen.getByRole('group', { name: 'Impact of The champion left' })).getByRole('button', { name: 'High' })).toHaveAttribute('aria-pressed', 'true');

    setDAL(localStorageDAL);
    await user.click(screen.getByRole('button', { name: 'Add 1 risk' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(titles()).toEqual(['The champion left']);
  });

  it('a group estimate stays in its dialog until it is stored: the meeting cannot be held again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();
    render(<FinancialModelingView projectId="p1" />);
    const financials = () => useStore.getState().prismProjects[0]!.financials;
    await user.click(screen.getByRole('button', { name: 'Group estimate' }));
    await screen.findByRole('dialog', { name: 'Group Estimate' });
    for (const [name, estimate] of [['Ana', '40'], ['Ben', '50']] as const) {
      type('Name', name);
      type('Estimate (%)', estimate);
      await user.click(screen.getByRole('button', { name: 'Add' }));
    }
    await user.click(screen.getByRole('button', { name: 'Show estimates' }));

    // A colleague typed a chance of their own at the same moment.
    const theirs = { ...PROJECT, financials: { ...PROJECT.financials, probabilityCommercialSuccess: 0.3, probabilitiesSetAt: '2026-12-20T00:00:00.000Z' }, updatedAt: '2026-12-20T00:00:00.000Z' };
    window.localStorage.setItem('prismos-prism-projects', JSON.stringify([theirs]));
    await user.click(screen.getByRole('button', { name: 'Use 45.0%' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledOnce());
    expect(financials().probabilityCommercialSuccess).toBe(0.3);
    expect(financials()).not.toHaveProperty('groupEstimates');
    expect(within(screen.getByRole('list', { name: 'Estimates, low to high' })).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['40%', '50%']);

    await user.click(screen.getByRole('button', { name: 'Use 45.0%' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    // What it replaced is their value now.
    expect(financials()).toMatchObject({ probabilityCommercialSuccess: 0.45, groupEstimates: [{ people: ['Ana', 'Ben'], rounds: [[0.4, 0.5]], before: 0.3 }] });
    expect(screen.getByText(/^Group estimate of 2, .* · 40% to 50% · was 30%$/)).toBeInTheDocument();
  });

  it('a gate decision says it is recorded, with the page to print, only once it is stored', async () => {
    let land: () => void = noop;
    const record = vi.fn(() => new Promise<void>((resolve) => { land = resolve; }));
    setDAL({ ...localStorageDAL, gateReviews: { ...localStorageDAL.gateReviews, record } });
    const user = userEvent.setup();
    render(<GateReviewsSection projectId="p1" gateNumber={3} />);
    await user.click(screen.getByRole('button', { name: 'New Review' }));
    await recordKill(user);

    expect(record).toHaveBeenCalledOnce();
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Record Review' })).toBeDisabled();

    await act(async () => land());
    const { id } = useStore.getState().gateReviews[0]!;
    expect(toast.success).toHaveBeenCalledExactlyOnceWith('Gate 4: Kill. Project killed.', expect.objectContaining({ id }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(record).toHaveBeenCalledOnce();
  });

  it('a scenario another tab saved since it was loaded is shown, not written over', async () => {
    const user = userEvent.setup();
    render(<ScenarioPageContent />);
    await user.click(screen.getByRole('combobox', { name: 'Load saved scenario' }));
    await user.click(screen.getByRole('option', { name: 'Base case' }));
    type('Scenario name', 'Mine');

    const theirs = { ...SCENARIO, name: 'Theirs', includedProjectIds: [], updatedAt: '2026-12-20T00:00:00.000Z' };
    window.localStorage.setItem('prismos-scenarios', JSON.stringify([theirs]));
    await act(() => useStore.getState().loadScenarios());
    await user.click(screen.getByRole('button', { name: 'Update' }));

    expect(toast.error).toHaveBeenCalledWith('Someone else changed “Theirs”, so your change was not saved. Their version is shown.');
    expect(screen.getByLabelText('Scenario name')).toHaveValue('Theirs');
    expect(JSON.parse(window.localStorage.getItem('prismos-scenarios')!)).toEqual([theirs]);

    // From their version, a change goes through.
    type('Scenario name', 'Agreed');
    await user.click(screen.getByRole('button', { name: 'Update' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Scenario "Agreed" updated.'));
  });
});

describe('a refused project save in one browser', () => {
  const BRIEF = { productDescription: 'Old film', targetMarket: '', valueProposition: '', technicalApproach: '', competitiveLandscape: '' };
  const MINE = { ...PROJECT, canvas: BRIEF };
  const THEIRS = { ...MINE, name: 'Renamed', canvas: { ...BRIEF, productDescription: 'Their film' }, updatedAt: '2026-12-20T00:00:00.000Z' };
  const KEY = 'prismos-prism-projects';
  const stored = () => JSON.parse(window.localStorage.getItem(KEY) ?? '[]') as (typeof MINE)[];
  const shown = () => useStore.getState().prismProjects;
  const typeInBrief = async (text: string) => {
    type('Product Description', text);
    // As when the tab is left: the text goes out at once.
    await act(async () => {
      window.dispatchEvent(new Event('pagehide'));
      await flushQueuedPrismProjectWrites();
    });
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    window.localStorage.clear();
    setDAL(localStorageDAL);
    seedStore({ prismProjects: [MINE] });
    await useStore.getState().loadPrismData();
  });
  afterEach(() => vi.restoreAllMocks());

  it('with no brief open: shows the stored copy and says why, once', async () => {
    window.localStorage.setItem(KEY, JSON.stringify([THEIRS]));
    useStore.getState().updatePrismProject('p1', { canvas: { ...BRIEF, productDescription: 'My film' } });
    expect(await flushQueuedPrismProjectWrites()).toBe(false);

    expect(shown()[0]).toMatchObject({ name: 'Renamed', canvas: { productDescription: 'Their film' } });
    expect(toast.error).toHaveBeenCalledExactlyOnceWith('Someone else changed “Renamed”, so your change was not saved. Their version is shown.');
    expect(stored()).toEqual([THEIRS]);
  });

  it('with the brief open: shows both texts, says nothing more, and saves the one chosen', async () => {
    render(<ProjectCanvas projectId="p1" />);
    window.localStorage.setItem(KEY, JSON.stringify([THEIRS]));
    await typeInBrief('My film');

    expect(screen.getByRole('textbox', { name: 'Product Description' })).toHaveValue('My film');
    expect(screen.getByRole('group', { name: 'Their version: Product Description' })).toHaveTextContent('Their film');
    expect(toast.error).not.toHaveBeenCalled();
    expect(stored()).toEqual([THEIRS]);

    fireEvent.click(screen.getByRole('button', { name: 'Keep mine: Product Description' }));
    await act(async () => {
      window.dispatchEvent(new Event('pagehide'));
      await flushQueuedPrismProjectWrites();
    });
    expect(stored()[0]).toMatchObject({ name: 'Renamed', canvas: { productDescription: 'My film' } });
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('with the brief open on a project deleted elsewhere: says so, and does not try again', async () => {
    render(<ProjectCanvas projectId="p1" />);
    window.localStorage.setItem(KEY, '[]');
    await typeInBrief('My film');

    expect(toast.error).toHaveBeenCalledExactlyOnceWith('“Alpha” was deleted, so your change was not saved.');
    expect(shown()).toEqual([]);
    expect(screen.queryByText('Not saved yet. Trying again.')).toBeNull();
    expect(stored()).toEqual([]);
  });

  it("with the brief open when the browser's saved data is cleared: keeps the text and writes nothing short", async () => {
    const stopWatching = watchSharedData(noop);
    render(<ProjectCanvas projectId="p1" />);
    window.localStorage.clear();
    await typeInBrief('My film');

    expect(screen.getByRole('textbox', { name: 'Product Description' })).toHaveValue('My film');
    expect(screen.getByText('Not saved yet. Trying again.')).toBeInTheDocument();
    expect(shown()[0]!.canvas).toMatchObject({ productDescription: 'My film' });
    expect(toast.error).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(KEY)).toBeNull();
    stopWatching();
  });
});
