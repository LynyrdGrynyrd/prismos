import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataAccessLayer } from '@/composition/data/dal';
import { localStorageDAL } from '@/composition/data/dal-client';
import { DalHttpError } from '@/composition/data/dal-http-error';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { useStore } from '@/composition/store';
import { setDAL } from '@/composition/store/dal-provider';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { seedStore } from '@/composition/testing/seed-store';
import { GateReviewsSection } from '@/modules/gates/ui/GateReviewsSection';
import { IdeaReviewDialog } from '@/modules/ideas/ui/IdeaReviewDialog';
import { SubmitIdeaModal } from '@/modules/ideas/ui/SubmitIdeaModal';
import { AddPrismProjectModal } from '@/modules/projects/ui/AddPrismProjectModal';
import { ScenarioPageContent } from '@/modules/scenarios/ui/ScenarioPageContent';
import { ObjectiveDialog } from '@/modules/strategy/ui/ObjectiveDialog';

const { toast, push } = vi.hoisted(() => ({ toast: { success: vi.fn(), error: vi.fn() }, push: vi.fn() }));
vi.mock('sonner', () => ({ toast }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/modules/scenarios/ui/OptimizerCompareCard', () => ({ OptimizerCompareCard: () => null }));

const [demo] = DEMO_SETS;
const PROJECT = makeProject({ id: 'p1', name: 'Alpha', stage: 'development', gateNumber: 3 });
const IDEA = { ...demo.ideas[0]!, id: 'i1', title: 'An idea', status: 'submitted' as const };
const SCENARIO = { id: 's1', name: 'Base case', includedProjectIds: ['p1'], createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' };

/** The localStorage DAL whose writes of one kind are all refused. */
function refusing(kind: 'projects' | 'ideas' | 'scenarios' | 'objectives' | 'gateReviews'): DataAccessLayer {
  const refuse = vi.fn().mockRejectedValue(new DalHttpError('DAL API error 500', 500));
  return { ...localStorageDAL, [kind]: { ...localStorageDAL[kind], create: refuse, update: refuse, delete: refuse, record: refuse } };
}

async function type(user: UserEvent, label: string | RegExp, text: string): Promise<void> {
  const input = screen.getByLabelText(label);
  await user.clear(input);
  await user.type(input, text);
}

interface Case {
  what: string;
  kind: Parameters<typeof refusing>[0];
  act: (user: UserEvent) => Promise<void>;
  /** What the user typed or chose, still there to try again. */
  kept: () => void;
}

const noop = () => {};

const CASES: Case[] = [
  {
    what: 'a new idea',
    kind: 'ideas',
    act: async (user) => {
      render(<SubmitIdeaModal open onOpenChange={noop} />);
      await type(user, /^Title/, 'My idea');
      await type(user, /^Description/, 'Worth a look');
      await type(user, /^Submitted By/, 'Dana');
      await user.click(screen.getByRole('button', { name: /^Submit/ }));
    },
    kept: () => expect(screen.getByLabelText(/^Title/)).toHaveValue('My idea'),
  },
  {
    what: 'an idea review',
    kind: 'ideas',
    act: async (user) => {
      render(<IdeaReviewDialog idea={IDEA} open onOpenChange={noop} onCloseAutoFocus={noop} />);
      await type(user, /^Title/, 'A better title');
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
    kept: () => expect(useStore.getState().prismIdeas[0]).toMatchObject({ status: 'submitted' }),
  },
  {
    what: 'a new project',
    kind: 'projects',
    act: async (user) => {
      render(<AddPrismProjectModal open onOpenChange={noop} trigger={<button type="button">Add</button>} />);
      await type(user, /^Project Name/, 'New project');
      await type(user, /^Description/, 'What it is');
      await type(user, /^Sponsor/, 'Ana');
      await type(user, /^Project Lead/, 'Ben');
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
      await type(user, /^Title/, 'Grow');
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add Objective' }));
    },
    kept: () => expect(screen.getByLabelText(/^Title/)).toHaveValue('Grow'),
  },
  {
    what: 'a new scenario',
    kind: 'scenarios',
    act: async (user) => {
      render(<ScenarioPageContent />);
      await type(user, 'Scenario name', 'Budget cut');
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
      await user.click(screen.getByRole('radio', { name: 'Kill' }));
      await type(user, /^Rationale/, 'The market is gone, on every estimate we have.');
      await user.click(screen.getByRole('button', { name: 'Record Review' }));
    },
    kept: () => {
      expect(screen.getByLabelText(/^Rationale/)).toHaveValue('The market is gone, on every estimate we have.');
      expect(screen.getByRole('button', { name: 'Record Review' })).toBeEnabled();
      expect(screen.getByRole('dialog', { name: 'Gate 4 Review' })).toBeInTheDocument();
    },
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
    setDAL(localStorageDAL);
    seedStore({ prismProjects: [PROJECT], prismIdeas: [IDEA], scenarios: [SCENARIO], objectives: [], gateReviews: [], scorecards: [], postLaunchReviews: [] });
    await useStore.getState().loadPrismData();
    await useStore.getState().loadGateReviews();
    await useStore.getState().loadScenarios();
  });
  afterEach(() => vi.restoreAllMocks());

  it.each(CASES)('$what: says why once, never that it worked, and keeps what was entered', async ({ kind, act: perform, kept }) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const before = { ...window.localStorage };
    setDAL(refusing(kind));

    await perform(userEvent.setup());

    await waitFor(() => expect(toast.error).toHaveBeenCalledOnce());
    expect(toast.error.mock.calls[0]![0]).toMatch(/could not be saved/);
    expect(toast.success).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    expect({ ...window.localStorage }).toEqual(before);
    kept();
  });

  it.each(CASES)('$what: one that is stored says so', async ({ act: perform }) => {
    await perform(userEvent.setup());

    await waitFor(() => expect(toast.success).toHaveBeenCalledOnce());
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('a scenario another tab saved since it was loaded is shown, not written over', async () => {
    const user = userEvent.setup();
    render(<ScenarioPageContent />);
    await user.click(screen.getByRole('combobox', { name: 'Load saved scenario' }));
    await user.click(screen.getByRole('option', { name: 'Base case' }));
    await type(user, 'Scenario name', 'Mine');

    const theirs = { ...SCENARIO, name: 'Theirs', includedProjectIds: [], updatedAt: '2026-12-20T00:00:00.000Z' };
    window.localStorage.setItem('prismos-scenarios', JSON.stringify([theirs]));
    await act(() => useStore.getState().loadScenarios());
    await user.click(screen.getByRole('button', { name: 'Update' }));

    expect(toast.error).toHaveBeenCalledWith('Someone else changed “Theirs”, so your change was not saved. Their version is shown.');
    expect(screen.getByLabelText('Scenario name')).toHaveValue('Theirs');
    expect(JSON.parse(window.localStorage.getItem('prismos-scenarios')!)).toEqual([theirs]);

    // From their version, a change goes through.
    await type(user, 'Scenario name', 'Agreed');
    await user.click(screen.getByRole('button', { name: 'Update' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Scenario "Agreed" updated.'));
  });
});
