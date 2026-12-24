import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { afterEach, beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import { localStorageDAL } from '@/composition/data/dal-client';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { reviewedGate } from '@/modules/projects/model';
import { VBS_ITEM_IDS, type ScorecardRecord, type ScorecardRater } from '@/modules/strategy/model';
import { VbsScorecard } from '../VbsScorecard';

const PROJECT = makeProject({ id: 'p1', gateNumber: 3, stage: 'development' });
/** The gate a review of the project decides: Gate 4 closes development. */
const GATE = reviewedGate(PROJECT);
const all = (score: number) => Object.fromEntries(VBS_ITEM_IDS.map((id) => [id, score]));
const rater = (id: string, role: ScorecardRater['role'], scores: Record<string, number>): ScorecardRater => ({
  id,
  name: `${role === 'gatekeeper' ? 'Gatekeeper' : 'Member'} ${id}`,
  role,
  scores,
  scoredAt: '2026-12-12T00:00:00.000Z',
});
const scorecard = (raters: ScorecardRater[], gateNumber = GATE): ScorecardRecord => ({
  id: `sc-${gateNumber}`,
  projectId: 'p1',
  kind: 'vbs-2023',
  gateNumber,
  raters,
  createdAt: '2026-12-12T00:00:00.000Z',
  updatedAt: '2026-12-12T00:00:00.000Z',
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const results = () => screen.getByRole('region', { name: "Gatekeepers' result" });
/** The big number before "of 100". */
const total = () => within(results()).getByText('of 100').previousElementSibling;

describe('VbsScorecard (S-09)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    setDAL(localStorageDAL);
    useStore.setState({ prismProjects: [PROJECT], scorecards: [] });
  });

  afterEach(() => resetDALForTests());

  it('shows a viewer the scores and result, with no way to add, score or remove a rater (D-02)', () => {
    useStore.setState({ scorecards: [scorecard([rater('g1', 'gatekeeper', all(7))])], viewerRole: 'viewer' });
    onTestFinished(() => useStore.setState({ viewerRole: null }));
    render(<VbsScorecard project={PROJECT} />);
    expect(total()).toHaveTextContent('70');
    expect(screen.queryByRole('button', { name: /^Add|^Remove/ })).toBeNull();
    for (const button of screen.getAllByRole('button', { name: /Score \d+ of 10/ })) expect(button).toBeDisabled();
  });

  // The server takes an evaluator's own row and nothing else.
  it('lets an evaluator add, score and take off their own row only', async () => {
    const user = userEvent.setup();
    const stored = scorecard([rater('g1', 'gatekeeper', all(7))]);
    await localStorageDAL.projects.create(PROJECT);
    await localStorageDAL.scorecards.create(stored);
    useStore.setState({ scorecards: [stored], viewerRole: 'evaluator', viewer: { id: 'eve', name: 'Eve Evaluator' } });
    onTestFinished(() => useStore.setState({ viewerRole: null, viewer: null }));
    render(<VbsScorecard project={PROJECT} />);

    expect(screen.queryByLabelText('Rater name')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull();
    for (const button of screen.getAllByRole('button', { name: /Score \d+ of 10/ })) expect(button).toBeDisabled();

    await user.click(screen.getByRole('radio', { name: 'Team' }));
    await user.click(screen.getByRole('button', { name: 'Add Eve Evaluator' }));
    expect(screen.queryByRole('button', { name: 'Add Eve Evaluator' })).toBeNull();
    await user.click(screen.getAllByRole('button', { name: 'Score 4 of 10' })[0]!);
    expect(useStore.getState().scorecards[0]?.raters[1]).toMatchObject({ name: 'Eve Evaluator', role: 'team', userId: 'eve', scores: { S1: 4 } });

    await user.click(screen.getByRole('button', { name: /g1/ }));
    expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: /^Eve Evaluator/ }));
    expect(screen.getByRole('button', { name: 'Remove Eve Evaluator' })).toBeInTheDocument();
  });

  it('adds a gatekeeper, scores all ten items, and shows the total, its band and the factors', async () => {
    const user = userEvent.setup();
    const { container } = render(<VbsScorecard project={PROJECT} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Value-Based Scorecard' })).toBeInTheDocument();
    expect(screen.getByText('No raters yet.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Rater name'), 'Ana Ruiz');
    await user.click(screen.getByRole('button', { name: 'Add Rater' }));
    expect(screen.getByRole('button', { name: 'Ana Ruiz · Gatekeeper' })).toHaveAttribute('aria-pressed', 'true');

    // S items 8 and 8, R items 5 and 5, every W item 6: 62.1 of 100 (the spec's worked case).
    const scores: Record<string, number> = { ...all(6), S1: 8, S2: 8, R1: 5, R2: 5 };
    const names = ['Strategic importance', 'Mission importance', 'NPV at a risk-adjusted rate', 'Productivity index vs the portfolio average', 'Unique superior product', 'Market attractiveness', 'Leverages core competencies', 'Value in use', 'Familiarity', 'Technical fit and feasibility'];
    for (const [index, name] of names.entries()) {
      const group = screen.getByRole('toolbar', { name });
      await user.click(within(group).getByRole('button', { name: `Score ${scores[VBS_ITEM_IDS[index]!]} of 10` }));
    }

    const panel = results();
    expect(total()).toHaveTextContent(/^62\.1$/);
    expect(within(panel).getByText('60–65').querySelector('svg')).not.toBeNull();
    expect(within(panel).getByText('10 of 10 scored')).toBeInTheDocument();
    expect(within(panel).getByText('Strategy and mission').nextElementSibling).toHaveTextContent('8.0');
    expect(within(panel).getByText('Likelihood of winning').nextElementSibling).toHaveTextContent('6.0');
    expect(container.querySelector('input[type="range"]')).toBeNull();
    expect(await axe(container)).toHaveNoViolations();

    await settle();
    const stored = await localStorageDAL.scorecards.list();
    expect(stored).toHaveLength(1);
    expect(GATE).toBe(4);
    expect(stored[0]).toMatchObject({ projectId: 'p1', kind: 'vbs-2023', gateNumber: 4 });
    expect(stored[0]?.raters[0]?.scores).toEqual(scores);
  });

  it('shows no total until all ten items are scored', () => {
    const { W6: _missing, ...nine } = all(7);
    useStore.setState({ scorecards: [scorecard([rater('a', 'gatekeeper', nine)])] });
    render(<VbsScorecard project={PROJECT} />);

    const panel = results();
    expect(total()).toHaveTextContent(/^—$/);
    expect(within(panel).getByText('9 of 10 scored')).toBeInTheDocument();
    expect(within(panel).queryByText(/Below 60|60–65|65 or above/)).toBeNull();
  });

  it.each([
    [5, 'Below 60', 'bg-warning/10'],
    [6, '60–65', 'bg-muted'],
    [7, '65 or above', 'bg-success/10'],
  ])('labels a total of all %s with its band: a color, an icon and a word', (score, band, color) => {
    useStore.setState({ scorecards: [scorecard([rater('a', 'gatekeeper', all(score))])] });
    render(<VbsScorecard project={PROJECT} />);
    // All 5s give 49.98, all 6s 59.98 (shown 60.0), all 7s 69.98.
    const badge = within(results()).getByText(band);
    expect(badge.querySelector('svg')).not.toBeNull();
    expect(badge).toHaveClass(color);
  });

  it('lets a team member score blind until every gatekeeper is done', async () => {
    const user = userEvent.setup();
    const { W6: _missing, ...nine } = all(6);
    useStore.setState({ scorecards: [scorecard([rater('a', 'gatekeeper', nine), rater('t', 'team', { S1: 2 })])] });
    render(<VbsScorecard project={PROJECT} />);

    await user.click(screen.getByRole('button', { name: 'Member t · Team' }));
    expect(screen.getByText('Scores hidden until gatekeepers finish')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Member t · Team · 1 of 10 scored/ })).toBeInTheDocument();
    const strategic = screen.getByRole('toolbar', { name: 'Strategic importance' });
    expect(within(strategic).queryByRole('button', { pressed: true })).toBeNull();

    await user.click(within(screen.getByRole('toolbar', { name: 'Mission importance' })).getByRole('button', { name: 'Score 4 of 10' }));
    expect(useStore.getState().scorecards[0]?.raters[1]?.scores).toEqual({ S1: 2, S2: 4 });
    expect(screen.getByRole('heading', { name: /Member t · Team · 2 of 10 scored/ })).toBeInTheDocument();
  });

  it('reads the gatekeepers only, flags an item they disagree on, and hides team scores until every gatekeeper is done', () => {
    const { W6: _missing, ...nine } = all(6);
    useStore.setState({
      scorecards: [
        scorecard([
          rater('a', 'gatekeeper', { ...all(8), S1: 2 }),
          rater('b', 'gatekeeper', { ...nine, S1: 8 }),
          rater('t', 'team', all(0)),
        ]),
      ],
    });
    const { unmount } = render(<VbsScorecard project={PROJECT} />);

    const panel = results();
    expect(within(panel).getByText('Team').nextElementSibling).toHaveTextContent('Hidden until gatekeepers finish');
    expect(within(panel).queryByText('Member t · Team')).toBeNull();
    // S1: 2 and 8 → SD 4.2, a disagreement. S = 0.5 × 5 + 0.5 × 7 = 6.0; the team's zeros would make it 4.0.
    expect(within(within(panel).getByRole('list')).getByText('Strategic importance')).toBeInTheDocument();
    expect(within(panel).getByText('Strategy and mission').nextElementSibling).toHaveTextContent('6.0');
    unmount();

    useStore.setState({
      scorecards: [scorecard([rater('a', 'gatekeeper', all(8)), rater('b', 'gatekeeper', all(6)), rater('t', 'team', all(0))])],
    });
    render(<VbsScorecard project={PROJECT} />);
    expect(within(results()).getByText('Member t · Team').closest('tr')).toHaveTextContent('0.0');
  });

  it('scores the scorecard for the gate under review, leaving another gate’s alone', async () => {
    const user = userEvent.setup();
    const earlier = scorecard([rater('old', 'gatekeeper', all(9))], 3);
    useStore.setState({ scorecards: [earlier] });
    render(<VbsScorecard project={PROJECT} />);
    expect(screen.getByText('Gate 4')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Gatekeeper old/ })).toBeNull();

    await user.type(screen.getByLabelText('Rater name'), 'Lee Park');
    await user.click(screen.getByRole('radio', { name: 'Team' }));
    await user.click(screen.getByRole('button', { name: 'Add Rater' }));

    const scorecards = useStore.getState().scorecards;
    expect(scorecards).toHaveLength(2);
    expect(scorecards[0]).toBe(earlier);
    expect(scorecards[1]).toMatchObject({ gateNumber: 4, raters: [{ name: 'Lee Park', role: 'team', scores: {} }] });
  });

  it('leaves the project and its PRISM evaluations untouched when the VBS is scored', async () => {
    const user = userEvent.setup();
    const projects = useStore.getState().prismProjects;
    useStore.setState({ scorecards: [scorecard([rater('a', 'gatekeeper', {})])] });
    render(<VbsScorecard project={PROJECT} />);

    await user.click(within(screen.getByRole('toolbar', { name: 'Strategic importance' })).getByRole('button', { name: 'Score 9 of 10' }));

    expect(useStore.getState().scorecards[0]?.raters[0]?.scores).toEqual({ S1: 9 });
    expect(useStore.getState().prismProjects).toBe(projects);
  });

  it('refuses a blank rater name', async () => {
    const user = userEvent.setup();
    render(<VbsScorecard project={PROJECT} />);
    await user.click(screen.getByRole('button', { name: 'Add Rater' }));
    expect(screen.getByText('Enter a name')).toBeInTheDocument();
    expect(useStore.getState().scorecards).toEqual([]);
  });

  it('removes a rater and their scores after a confirm', async () => {
    const user = userEvent.setup();
    useStore.setState({ scorecards: [scorecard([rater('a', 'gatekeeper', all(8)), rater('b', 'gatekeeper', all(6))])] });
    render(<VbsScorecard project={PROJECT} />);

    await user.click(screen.getByRole('button', { name: 'Remove Gatekeeper a' }));
    await user.click(screen.getByRole('button', { name: 'Remove Rater' }));

    await waitFor(() => expect(useStore.getState().scorecards[0]?.raters.map((r) => r.id)).toEqual(['b']));
    expect(total()).toHaveTextContent(/^60\.0$/);
  });

  it('puts the gate ECV beside NPV and the PI against the active mean beside the productivity index', () => {
    const other = makeProject({ id: 'p2' });
    useStore.setState({ prismProjects: [PROJECT, other], scorecards: [scorecard([rater('a', 'gatekeeper', {})])] });
    render(<VbsScorecard project={PROJECT} />);
    expect(screen.getByText(/^Gate 4 ECV \$/)).toBeInTheDocument();
    expect(screen.getByText(/^PI \d+\.\d\d · active mean \d+\.\d\d$/)).toBeInTheDocument();
  });

  it('leaves AI-adoption projects out of the active-mean PI (S-12)', () => {
    const aiPeer = makeProject({ id: 'p-ai', trackType: 'ai-adoption', processVariant: 'rapid', gateNumber: 2 });
    const cheaper = { ...aiPeer, financials: { ...aiPeer.financials, resourcesRemaining: 1000 } };
    useStore.setState({ prismProjects: [PROJECT, cheaper], scorecards: [scorecard([rater('a', 'gatekeeper', {})])] });
    render(<VbsScorecard project={PROJECT} />);
    // The mean is the project's own PI: the AI peer's would be a thousand times larger.
    const [, own, mean] = screen.getByText(/^PI .* · active mean /).textContent!.match(/^PI (\S+) · active mean (\S+)$/)!;
    expect(mean).toBe(own);
  });
});
