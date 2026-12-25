import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { localStorageDAL } from '@/composition/data/dal-client';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { SPARK_CRITERIA, SPARK_ITEM_IDS, type ScorecardRecord } from '@/modules/strategy/model';
import { SparkScorecard } from '../SparkScorecard';

// RAPID Stage 2 (development), closed by Gate 3, Go to Pilots.
const TOOL = makeProject({ id: 'ai', name: 'Formulation Copilot', trackType: 'ai-adoption', processVariant: 'rapid', stage: 'development', gateNumber: 2 });
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const results = () => screen.getByRole('region', { name: "Gatekeepers' result" });
const total = () => within(results()).getByText('of 100').previousElementSibling;

describe('SparkScorecard', () => {
  beforeEach(() => {
    window.localStorage.clear();
    setDAL(localStorageDAL);
    useStore.setState({ prismProjects: [TOOL], scorecards: [] });
  });

  afterEach(() => resetDALForTests());

  it('scores the seven criteria 0-10 and shows the total, 65 or above with an icon, for the gate under review', async () => {
    const user = userEvent.setup();
    const { container } = render(<SparkScorecard project={TOOL} />);
    expect(screen.getByRole('heading', { level: 2, name: 'SPARK Scorecard' })).toBeInTheDocument();
    expect(screen.getByText('Gate 3')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Rater name'), 'Priya Nair');
    await user.click(screen.getByRole('button', { name: 'Add Rater' }));

    // The spec's case: 8, 7, 6, 5, 9, 6, 7 gives 68.5.
    const values = [8, 7, 6, 5, 9, 6, 7];
    for (const [index, criterion] of SPARK_CRITERIA.entries()) {
      const group = screen.getByRole('toolbar', { name: criterion.name });
      await user.click(within(group).getByRole('button', { name: `Score ${values[index]} of 10` }));
    }

    expect(total()).toHaveTextContent(/^68\.5$/);
    expect(within(results()).getByText('65 or above').querySelector('svg')).not.toBeNull();
    expect(within(results()).getByText('7 of 7 scored')).toBeInTheDocument();
    expect(screen.getByText('10 · Core to our AI strategy')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await settle();
    const [stored] = await localStorageDAL.scorecards.list();
    expect(stored).toMatchObject({ projectId: 'ai', kind: 'spark-2025', gateNumber: 3 });
    expect(stored?.raters[0]?.scores).toEqual(Object.fromEntries(SPARK_ITEM_IDS.map((id, i) => [id, values[i]])));
  });

  it('a colleague who removes the open rater leaves nobody open: the next tap lands in no other row', async () => {
    const user = userEvent.setup();
    const [item] = SPARK_ITEM_IDS;
    const rater = (id: string, name: string, scores: Record<string, number>) => ({ id, name, role: 'gatekeeper' as const, scores, scoredAt: '2026-12-01T00:00:00.000Z' });
    const record = (raters: ScorecardRecord['raters']): ScorecardRecord => ({ id: 'sc', projectId: 'ai', kind: 'spark-2025', gateNumber: 3, raters, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' });
    const [ann, lee] = [rater('ann', 'Ann', { [item!]: 3 }), rater('lee', 'Lee', {})];
    useStore.setState({ scorecards: [record([lee, ann])] });
    render(<SparkScorecard project={TOOL} />);
    // Lee's row is the one open; nobody chose it by hand. The first tap makes it this page's.
    const tap = (score: number) => user.click(within(screen.getByRole('toolbar', { name: SPARK_CRITERIA[0]!.name })).getByRole('button', { name: `Score ${score} of 10` }));
    await tap(8);
    act(() => useStore.setState({ scorecards: [record([ann])] }));

    if (screen.queryByRole('toolbar', { name: SPARK_CRITERIA[0]!.name })) await tap(9);
    expect(useStore.getState().scorecards[0]!.raters).toEqual([ann]);
    expect(screen.queryByText('No raters yet.')).toBeNull();
  });

  it('says Below 65, with an icon, and shows no total until all seven are scored', () => {
    const scorecard = (scores: Record<string, number>): ScorecardRecord => ({
      id: 'sc',
      projectId: 'ai',
      kind: 'spark-2025',
      gateNumber: 3,
      raters: [{ id: 'g', name: 'Marco Ruiz', role: 'gatekeeper', scores, scoredAt: '2026-12-12T00:00:00.000Z' }],
      createdAt: '2026-12-12T00:00:00.000Z',
      updatedAt: '2026-12-12T00:00:00.000Z',
    });
    const fives = Object.fromEntries(SPARK_ITEM_IDS.map((id) => [id, 5]));
    useStore.setState({ scorecards: [scorecard(fives)] });
    const { unmount } = render(<SparkScorecard project={TOOL} />);
    expect(total()).toHaveTextContent(/^50\.0$/);
    expect(within(results()).getByText('Below 65').querySelector('svg')).not.toBeNull();
    unmount();

    const { ethics: _ethics, ...six } = fives;
    useStore.setState({ scorecards: [scorecard(six)] });
    render(<SparkScorecard project={TOOL} />);
    expect(total()).toHaveTextContent('—');
    expect(within(results()).getByText('6 of 7 scored')).toBeInTheDocument();
  });
});
