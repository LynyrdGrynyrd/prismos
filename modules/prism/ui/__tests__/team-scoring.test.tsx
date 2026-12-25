import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { DEFAULT_PS_MODEL } from '@/modules/prism/model';
import { calculateAllPrism } from '@/modules/prism/model/prism-calculator';
import { PRISM_CRITERIA } from '@/modules/prism/model/prism-criteria';
import type { PrismRater, PrismRaterScores } from '@/modules/projects/model';
import { REVIEWER_NAME_KEY } from '@/platform/storage/client-storage';
import { PrismScoringView } from '../PrismScoringView';

const toasts = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast: toasts }));

const person = (name: string): PrismRater => ({ id: name.toLowerCase(), name, type: 'human' });
/** Every sub-factor of the first `criteria` criteria at one score, so a whole card totals 10 × score. */
const card = (raterId: string, score: number, criteria = 7): PrismRaterScores => ({
  raterId,
  criterionScores: PRISM_CRITERIA.slice(0, criteria).map((c) => ({
    criterionId: c.id,
    subFactorScores: c.subFactors.map((sf) => ({ subFactorId: sf.id, score })),
  })),
});

function setUp(raters: PrismRater[], raterScores: PrismRaterScores[]) {
  const scored = { raters, raterScores };
  useStore.setState({
    viewerRole: null,
    scorecards: [],
    prismProjects: [
      makeProject({
        id: 'p1',
        prismEvaluations: [{
          id: 'e1', projectId: 'p1', name: 'Gate 3', mode: 'group', ...scored, criteriaVersion: 2,
          calculations: calculateAllPrism(scored, DEFAULT_PS_MODEL),
          createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
        }],
      }),
    ],
  });
  return render(<PrismScoringView projectId="p1" />);
}

const evaluation = () => useStore.getState().prismProjects[0]!.prismEvaluations.at(-1)!;
const cardOf = (raterId: string) => evaluation().raterScores.find((rs) => rs.raterId === raterId);
const raterButton = (name: RegExp) => within(screen.getByRole('group', { name: 'PRISM raters' })).getByRole('button', { name });
const openCard = () => screen.getByRole('region', { name: /’s PRISM card$/ });
const scoreFirst = async (user: ReturnType<typeof userEvent.setup>, score: number) =>
  user.click(within(openCard()).getAllByRole('button', { name: `Score ${score} of 10` })[0]!);
const add = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  await user.click(screen.getAllByRole('button', { name: 'Add Rater' })[0]!);
  await user.type(screen.getByLabelText('New rater’s name'), `${name}{Enter}`);
};
const fill = (raterId: string, score: number) =>
  act(() =>
    useStore.getState().updatePrismRaterScoresBatch('p1', evaluation().id, raterId,
      card(raterId, score).criterionScores.flatMap((c) => c.subFactorScores.map((sf) => ({ criterionId: c.criterionId, ...sf })))),
  );

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  toasts.success.mockReset();
  window.localStorage.clear();
});

describe('scoring PRISM as a team', () => {
  it('names whose card is open, and a score changes that card only', async () => {
    const user = userEvent.setup();
    setUp([person('Ana'), person('Ben'), person('Cal')], [card('ana', 8), card('ben', 6), card('cal', 4)]);
    expect(screen.getByRole('region', { name: 'Ana’s PRISM card' })).toBeInTheDocument();
    expect(within(openCard()).getByText('80.0')).toBeInTheDocument();
    const others = [cardOf('ana'), cardOf('cal')];

    await user.click(raterButton(/^Ben/));
    expect(screen.getByRole('region', { name: 'Ben’s PRISM card' })).toBeInTheDocument();
    expect(raterButton(/^Ben/)).toHaveAttribute('aria-pressed', 'true');
    await scoreFirst(user, 1);

    expect(cardOf('ben')!.criterionScores[0]!.subFactorScores[0]!.score).toBe(1);
    expect([cardOf('ana'), cardOf('cal')]).toEqual(others);
    expect(await axe(screen.getByRole('tabpanel'))).toHaveNoViolations();
  });

  it('opens an empty card for a person added by name, and leaves the first person’s alone', async () => {
    const user = userEvent.setup();
    setUp([person('Ana')], [card('ana', 8)]);
    const first = cardOf('ana');
    await add(user, ' Ben ');

    expect(evaluation().raters.map((r) => [r.name, r.type])).toEqual([['Ana', 'human'], ['Ben', 'human']]);
    expect(screen.getByRole('region', { name: 'Ben’s PRISM card' })).toBeInTheDocument();
    expect(within(openCard()).getByText('0 of 7 scored')).toBeInTheDocument();
    await scoreFirst(user, 3);
    expect(cardOf('ana')).toEqual(first);
  });

  it('refuses a blank name and one already on the list, on the field', async () => {
    const user = userEvent.setup();
    setUp([person('Ana')], [card('ana', 8)]);
    await add(user, ' ');
    expect(screen.getByLabelText('New rater’s name')).toHaveAccessibleDescription('Enter a name');
    await user.type(screen.getByLabelText('New rater’s name'), 'ana{Enter}');
    expect(screen.getByLabelText('New rater’s name')).toHaveAccessibleDescription('Ana is already on the list');
    expect(evaluation().raters).toHaveLength(1);
  });

  it('hides the others’ scores from a rater who has not finished, then shows the team’s', async () => {
    const user = userEvent.setup();
    setUp([person('Ana'), person('Ben')], [card('ana', 8), card('ben', 5, 1)]);
    // Ana is done and Ben is not: her card has no team score yet.
    expect(within(openCard()).queryByText(/^Team/)).toBeNull();

    await user.click(raterButton(/^Ben/));
    // Neither Ana's total nor her criterion scores: Ben's own, and dashes where he has none.
    expect(within(openCard()).getByText('1 of 7 scored')).toBeInTheDocument();
    expect(within(openCard()).getByText('5.0')).toBeInTheDocument();
    expect(within(openCard()).getAllByText('—')).toHaveLength(6);
    expect(screen.queryByText(/80\.0|8\.0|\b75%/)).toBeNull();
    expect(within(openCard()).getByText('Team score hidden until this card is complete')).toBeInTheDocument();

    fill('ben', 6);
    expect(within(openCard()).getByText('60.0')).toBeInTheDocument();
    expect(within(openCard()).getByText('70.0')).toBeInTheDocument();
    expect(within(openCard()).queryByText(/hidden/)).toBeNull();
  });

  it('renames the open card’s rater', async () => {
    const user = userEvent.setup();
    setUp([person('Ana'), person('Ben')], [card('ana', 8), card('ben', 5)]);
    await user.click(screen.getByRole('button', { name: 'Rename Ana' }));
    const field = screen.getByLabelText('Name');
    expect(field).toHaveFocus();
    await user.clear(field);
    await user.type(field, 'Ana María{Enter}');
    expect(evaluation().raters.map((r) => r.name)).toEqual(['Ana María', 'Ben']);
    expect(screen.getByRole('region', { name: 'Ana María’s PRISM card' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Name')).toBeNull();
    expect(screen.getByRole('button', { name: 'Rename Ana María' })).toHaveFocus();
  });

  it('asks before removing a rater, and Undo puts them back with their scores', async () => {
    const user = userEvent.setup();
    setUp([person('Ana'), person('Ben')], [card('ana', 8), card('ben', 6)]);
    const before = evaluation();
    await user.click(screen.getByRole('button', { name: 'Remove Ana' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Remove Ana and their scores?' });
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(evaluation().raters).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Remove Ana' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove Rater' }));
    expect(evaluation().raters.map((r) => r.id)).toEqual(['ben']);
    expect(evaluation().raterScores.map((r) => r.raterId)).toEqual(['ben']);
    expect(evaluation().calculations.totalScore).toBeCloseTo(60, 10);
    expect(screen.getByRole('region', { name: 'Ben’s PRISM card' })).toBeInTheDocument();
    await waitFor(() => expect(raterButton(/^Ben/)).toHaveFocus());

    expect(toasts.success).toHaveBeenCalledWith('Removed Ana.', expect.anything());
    const { action } = toasts.success.mock.calls[0]![1] as { action: { label: string; onClick: () => void } };
    expect(action.label).toBe('Undo');
    act(() => action.onClick());
    expect(evaluation().raters).toEqual(before.raters);
    expect(evaluation().raterScores).toEqual(expect.arrayContaining(before.raterScores));
    expect(evaluation().calculations.totalScore).toBeCloseTo(70, 10);
  });

  it('takes back a score only from the card it was given on', async () => {
    const user = userEvent.setup();
    setUp([person('Ana'), person('Ben')], [card('ana', 8), card('ben', 6)]);
    await scoreFirst(user, 2);
    expect(screen.getByRole('button', { name: 'Undo last score' })).toBeEnabled();
    await user.click(raterButton(/^Ben/));
    expect(screen.getByRole('button', { name: 'Undo last score' })).toBeDisabled();
    await user.click(raterButton(/^Ana/));
    await user.click(screen.getByRole('button', { name: 'Undo last score' }));
    expect(cardOf('ana')).toEqual(card('ana', 8));
    expect(cardOf('ben')).toEqual(card('ben', 6));
  });

  it('lets a viewer open each card but not add, rename or remove anyone', async () => {
    const user = userEvent.setup();
    setUp([person('Ana'), person('Ben')], [card('ana', 8), card('ben', 6)]);
    act(() => useStore.setState({ viewerRole: 'viewer' }));
    await user.click(raterButton(/^Ben/));
    expect(within(openCard()).getByText('60.0')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Rename|Remove|^Add Rater$/ })).toBeNull();
  });
});

describe('who may score which card', () => {
  const eve = { id: 'eve-account', name: 'Eve Evaluator' };
  const dana = { id: 'dana-account', name: 'Dana Director' };
  const max: PrismRater = { ...person('Max'), userId: 'max-account' };
  const signedIn = (viewer: typeof eve | null, viewerRole: 'evaluator' | 'director' | null) => act(() => useStore.setState({ viewer, viewerRole }));
  afterEach(() => signedIn(null, null));
  const names = () => within(screen.getByRole('group', { name: 'PRISM raters' })).getAllByRole('button').map((b) => b.textContent);
  const scoreButton = () => within(openCard()).getAllByRole('button', { name: 'Score 3 of 10' })[0]!;
  // The Value-Based Scorecard below has an Add Rater of its own.
  const manage = () =>
    within(screen.getByRole('tabpanel')).queryAllByRole('button', { name: /^(Add Rater|Rename .*|Remove .*)$/ }).map((b) => b.getAttribute('aria-label') ?? b.textContent);

  it('one laptop: every card, and everyone managed. Signed in as an evaluator: their own card, and the others to read', async () => {
    const user = userEvent.setup();
    setUp([person('Ana'), max], [card('ana', 8), card('max', 6)]);

    // The facilitator on a shared browser opens, scores and manages anyone, an account's card included.
    await user.click(raterButton(/^Max/));
    expect(scoreButton()).toBeEnabled();
    expect(manage()).toEqual(['Add Rater', 'Rename Max', 'Remove Max']);

    // The same project, signed in: a card of their own opens, whatever was open before them.
    await user.click(raterButton(/^Ana/));
    signedIn(eve, 'evaluator');
    const before = evaluation();
    expect(names()).toEqual(['Ana · 7 of 7', 'Max · 7 of 7', 'Eve Evaluator · 0 of 7']);
    expect(manage()).toEqual([]);

    // The others' cards stay shut to them until their own is complete, and are never theirs to score.
    expect(scoreButton()).toBeDisabled();
    expect(within(openCard()).getByText('Scores hidden until your own card is complete')).toBeInTheDocument();
    expect(screen.queryByText(/80\.0/)).toBeNull();

    await user.click(raterButton(/^Eve/));
    await scoreFirst(user, 3);
    const own = evaluation().raters.at(-1)!;
    expect(own).toEqual({ id: expect.any(String), name: 'Eve Evaluator', type: 'human', userId: 'eve-account' });
    expect(evaluation().raters.slice(0, -1)).toEqual(before.raters);
    expect(evaluation().raterScores.slice(0, -1)).toEqual(before.raterScores);

    fill(own.id, 7);
    await user.click(raterButton(/^Ana/));
    expect(within(openCard()).getByText('80.0')).toBeInTheDocument();
    expect(scoreButton()).toBeDisabled();
  });

  it('opens a signed-in evaluator on their own card, stored or not yet', () => {
    signedIn(eve, 'evaluator');
    setUp([person('Ana'), { ...person('Eve Evaluator'), id: 'eve', userId: 'eve-account' }], [card('ana', 8), card('eve', 6, 2)]);
    act(() => useStore.setState({ viewerRole: 'evaluator' }));
    expect(screen.getByRole('region', { name: 'Eve Evaluator’s PRISM card' })).toBeInTheDocument();
    expect(within(openCard()).getByText('2 of 7 scored')).toBeInTheDocument();
  });

  it('lets a director add and score someone without an account, without joining in, and not score a member', async () => {
    const user = userEvent.setup();
    useStore.setState({ viewer: dana, scorecards: [], prismProjects: [makeProject({ id: 'p1' })] });
    signedIn(dana, 'director');
    render(<PrismScoringView projectId="p1" />);
    expect(screen.getByRole('region', { name: 'Dana Director’s PRISM card' })).toBeInTheDocument();
    await add(user, 'Ana');
    expect(evaluation().raters).toEqual([{ id: expect.any(String), name: 'Ana', type: 'human' }]);
    await scoreFirst(user, 9);
    expect(cardOf(evaluation().raters[0]!.id)?.criterionScores[0]!.subFactorScores[0]!.score).toBe(9);

    act(() => useStore.getState().addPrismRaterWithScores('p1', evaluation().id, max, card('max', 6)));
    await user.click(raterButton(/^Max/));
    // A director with no card of their own runs the session: nothing is hidden from them.
    expect(within(openCard()).getByText('60.0')).toBeInTheDocument();
    expect(scoreButton()).toBeDisabled();
    expect(manage()).toEqual(['Add Rater', 'Remove Max']);
  });
});

describe('the first rater’s name', () => {
  const unscored = () => {
    useStore.setState({ viewerRole: null, scorecards: [], prismProjects: [makeProject({ id: 'p1' })] });
    return render(<PrismScoringView projectId="p1" />);
  };

  it('is the reviewer name this browser holds', async () => {
    window.localStorage.setItem(REVIEWER_NAME_KEY, 'Dana Ortiz');
    const user = userEvent.setup();
    unscored();
    expect(screen.getByRole('region', { name: 'Dana Ortiz’s PRISM card' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Whose card is this?')).toBeNull();
    // The visit alone still writes nothing.
    expect(useStore.getState().prismProjects[0]!.prismEvaluations).toEqual([]);
    await scoreFirst(user, 7);
    expect(evaluation().raters.map((r) => r.name)).toEqual(['Dana Ortiz']);
  });

  it('is asked for in place when there is none, without holding up the scoring', async () => {
    const user = userEvent.setup();
    unscored();
    expect(screen.getByRole('region', { name: 'Rater 1’s PRISM card' })).toBeInTheDocument();
    expect(screen.queryByText(/Primary Rater/)).toBeNull();
    await scoreFirst(user, 7);
    const scored = cardOf(evaluation().raters[0]!.id);

    await user.type(screen.getByLabelText('Whose card is this?'), 'Dana{Enter}');
    expect(evaluation().raters).toHaveLength(1);
    expect(evaluation().raters[0]!.name).toBe('Dana');
    expect(cardOf(evaluation().raters[0]!.id)).toEqual(scored);
    expect(screen.queryByLabelText('Whose card is this?')).toBeNull();
    // Asked once: the next project starts with it.
    expect(window.localStorage.getItem(REVIEWER_NAME_KEY)).toBe('Dana');
    expect(await axe(screen.getByRole('tabpanel'))).toHaveNoViolations();
  });

  it('is asked for on a scorecard saved with the old "Primary Rater"', async () => {
    setUp([person('Primary Rater')], [card('primary rater', 8)]);
    expect(screen.getByRole('region', { name: 'Rater 1’s PRISM card' })).toBeInTheDocument();
    expect(screen.getByLabelText('Whose card is this?')).toBeInTheDocument();
    expect(screen.queryByText(/Primary Rater/)).toBeNull();
  });

  it('goes to the first person added when nobody has scored: no nameless second card', async () => {
    const user = userEvent.setup();
    unscored();
    await add(user, 'Ana');
    expect(evaluation().raters.map((r) => r.name)).toEqual(['Ana']);
    await add(user, 'Ben');
    expect(evaluation().raters.map((r) => r.name)).toEqual(['Ana', 'Ben']);
  });
});

describe('the team view', () => {
  const openTeam = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('tab', { name: 'Group' }));
    return screen.findByRole('region', { name: 'Team Score' });
  };

  it('asks for a second person by name when one has scored alone, not only for an AI rater', async () => {
    const user = userEvent.setup();
    setUp([person('Ana')], [card('ana', 8)]);
    const team = await openTeam(user);
    expect(within(team).getByText('Needs a second rater')).toBeInTheDocument();
    await user.click(within(team).getByRole('button', { name: 'Add Rater' }));
    await user.type(within(team).getByLabelText('New rater’s name'), 'Ben{Enter}');
    expect(evaluation().raters.map((r) => r.name)).toEqual(['Ana', 'Ben']);
    expect(within(team).queryByText('Needs a second rater')).toBeNull();
    expect(within(team).getByRole('listitem')).toHaveTextContent('Ben0 of 7 scored');
  });

  it('says who has not finished, and opens their card', async () => {
    const user = userEvent.setup();
    setUp([person('Ana'), person('Ben'), person('Cal')], [card('ana', 8), card('ben', 5, 2)]);
    const team = await openTeam(user);
    expect(within(team).getByText('Waiting for')).toBeInTheDocument();
    expect(within(team).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Ben2 of 7 scoredOpen Card', 'Cal0 of 7 scoredOpen Card']);
    // One complete card is one person's score, not the team's.
    expect(within(team).queryByText('80.0')).toBeNull();
    // A spread only where two of them scored the criterion.
    const spread = (criterion: string) => within(screen.getByRole('row', { name: new RegExp(`^${criterion}`) })).getAllByRole('cell').at(-1);
    expect(spread('Market Attractiveness')).toHaveTextContent('1.50');
    expect(spread('Leverages Marketing Strengths')).toHaveTextContent('—');
    expect(screen.queryByText(/(^|=)0\.0/)).toBeNull();
    expect(await axe(screen.getByRole('tabpanel'))).toHaveNoViolations();

    await user.click(within(team).getByRole('button', { name: 'Open Cal’s card' }));
    expect(screen.getByRole('region', { name: 'Cal’s PRISM card' })).toBeInTheDocument();
  });

  it('shows the mean of the complete cards, the spread and the debate zones', async () => {
    const user = userEvent.setup();
    setUp([person('Ana'), person('Ben'), person('Cal')], [card('ana', 9), card('ben', 5), card('cal', 1, 1)]);
    const team = await openTeam(user);
    expect(within(team).getByText('70.0')).toBeInTheDocument();
    expect(within(team).getByText('Mean of 2 raters')).toBeInTheDocument();
    expect(within(team).getAllByRole('listitem')).toHaveLength(1);
    // Every criterion, and the totals: 90 and 50 fall on both sides of 65.
    expect(screen.getAllByText('Debate')).toHaveLength(8);
  });
});

describe('announcing the total', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
  afterEach(() => vi.useRealTimers());

  it('reads a changed total once it settles, and nothing on arrival', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    setUp([person('Ana')], [card('ana', 8)]);
    const status = screen.getByRole('status', { name: 'Total PRISM score' });
    act(() => vi.advanceTimersByTime(5_000));
    expect(status).toBeEmptyDOMElement();

    // Three quick keystrokes on one factor (weight 4 of 10 on Product Advantage, 2.8): 80 − 1.12 per point.
    const said: string[] = [];
    const observer = new MutationObserver(() => said.push(status.textContent ?? ''));
    observer.observe(status, { childList: true, characterData: true, subtree: true });
    within(openCard()).getAllByRole('button', { name: 'Score 8 of 10' })[0]!.focus();
    await user.keyboard('765');
    expect(status).toBeEmptyDOMElement();
    act(() => vi.advanceTimersByTime(2_000));
    await waitFor(() => expect(status).toHaveTextContent('Ana: total 76.6 of 100'));
    observer.disconnect();
    expect(said).toHaveLength(1);
  });
});
