import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { afterEach, beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import { localStorageDAL } from '@/composition/data/dal-client';
import { seedStore } from '@/composition/testing/seed-store';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { useStore } from '@/composition/store';
import { makeObjective } from '@/composition/testing/fixtures/objectives';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { flushQueuedPrismProjectWrites, resetPrismProjectWriteQueueForTests } from '@/modules/projects/state';
import { StrategyPage } from '../StrategyPage';

const ELECTRIFY = makeObjective('okr-electrify', 'Win in vehicle electrification', 0, {
  owner: 'Dana Lee',
  period: '2027',
  keyResults: [
    { id: 'kr-1', title: 'Tier 1 approvals', unit: 'grades', baseline: 0, target: 2, current: 1, dueDate: '2027-06-30' },
    { id: 'kr-2', title: 'Parts converted', unit: 'parts', baseline: 0, target: 3, current: 3, dueDate: null },
  ],
});
const SPEED = makeObjective('okr-speed', 'Qualify faster', 1);

/** Lets the fire-and-forget DAL writes settle. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const card = (title: string) => screen.getByRole('article', { name: title });

async function fill(dialog: HTMLElement, label: string | RegExp, value: string) {
  const input = within(dialog).getAllByLabelText(label)[0]!;
  await userEvent.clear(input);
  await userEvent.type(input, value);
}

describe('StrategyPage (S-06)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetPrismProjectWriteQueueForTests();
    setDAL(localStorageDAL);
    seedStore({
      objectives: [ELECTRIFY, SPEED],
      prismProjects: [
        makeProject({ id: 'p-hffr', name: 'HFFR PA6', okrIds: ['okr-electrify'] }),
        makeProject({ id: 'p-glass', name: 'Long-Glass PP', okrIds: ['okr-electrify', 'okr-speed'] }),
      ],
    });
  });

  afterEach(() => {
    resetPrismProjectWriteQueueForTests();
    resetDALForTests();
  });

  it('shows each objective with its progress, key results and linked projects', async () => {
    const { container } = render(<StrategyPage />);

    const electrify = card('Win in vehicle electrification');
    expect(within(electrify).getByText('Dana Lee · 2027')).toBeInTheDocument();
    // Key results at 50% and 100%: the objective is at 75%.
    expect(within(electrify).getByText('75%')).toBeInTheDocument();
    expect(within(electrify).getByText('2 of 2 key results measured')).toBeInTheDocument();
    const results = within(electrify).getByRole('list', { name: 'Key results of Win in vehicle electrification' });
    expect(within(results).getByText('0 → 2 grades · Current 1 · Due Jun 30, 2027')).toBeInTheDocument();
    expect(within(results).getByText('50%')).toBeInTheDocument();
    expect(within(results).getByText('Done').querySelector('svg')).not.toBeNull();
    expect(within(electrify).getByRole('link', { name: 'HFFR PA6' })).toHaveAttribute('href', '/pipeline/p-hffr');
    expect(within(electrify).getByRole('link', { name: 'Long-Glass PP' })).toBeInTheDocument();

    // The coverage card's links land on each card (S-08).
    expect(electrify.id).toBe('objective-okr-electrify');

    const speed = card('Qualify faster');
    expect(within(speed).getByText('No key results')).toBeInTheDocument();
    expect(within(speed).queryByText(/key results measured|Not measured|No target/)).toBeNull();

    expect(await axe(container)).toHaveNoViolations();
  });

  it('shows whole percents without float error, says why a key result has no progress, and calls an objective done only when every result is', () => {
    seedStore({
      objectives: [
        makeObjective('okr-mixed', 'Mixed results', 0, {
          keyResults: [
            { id: 'up', title: 'Up 29 of 100', unit: '', baseline: 0, target: 100, current: 29, dueDate: null },
            { id: 'down', title: 'Down 43 of 100', unit: '', baseline: 100, target: 0, current: 43, dueDate: null },
            { id: 'no-target', title: 'No target yet', unit: '', baseline: 5, target: null, current: 6, dueDate: null },
            { id: 'no-reading', title: 'No reading yet', unit: '', baseline: 8, target: 25, current: null, dueDate: null },
            { id: 'flat', title: 'Hold steady', unit: '', baseline: 10, target: 10, current: 10, dueDate: null },
          ],
        }),
        makeObjective('okr-partial', 'Partly measured', 1, {
          keyResults: [
            { id: 'done', title: 'Finished', unit: '', baseline: 0, target: 1, current: 1, dueDate: null },
            { id: 'open', title: 'Not started', unit: '', baseline: 0, target: 1, current: null, dueDate: null },
          ],
        }),
        makeObjective('okr-unmeasured', 'Nothing measured', 2, {
          keyResults: [{ id: 'open', title: 'Not started', unit: '', baseline: 0, target: 1, current: null, dueDate: null }],
        }),
      ],
    });
    render(<StrategyPage />);

    const mixed = within(card('Mixed results')).getByRole('list');
    const row = (title: string) => within(mixed).getByText(title).closest('li')!;
    expect(within(row('Up 29 of 100')).getByText('29%')).toBeInTheDocument();
    expect(within(row('Down 43 of 100')).getByText('57%')).toBeInTheDocument();
    expect(within(row('No target yet')).getByText('No target')).toBeInTheDocument();
    expect(within(row('No reading yet')).getByText('Not measured')).toBeInTheDocument();
    expect(within(row('Hold steady')).getByText('Target equals baseline')).toBeInTheDocument();

    const partial = card('Partly measured');
    expect(within(partial).getByText('1 of 2 key results measured')).toBeInTheDocument();
    expect(within(partial).getAllByText('100%')).toHaveLength(2);
    // The finished key result is done; the objective is not, with one result unmeasured.
    expect(within(partial).getAllByText('Done')).toHaveLength(1);
    expect(within(within(partial).getByRole('list')).getByText('Done')).toBeInTheDocument();

    const unmeasured = card('Nothing measured');
    expect(within(unmeasured).getByText('0 of 1 key results measured')).toBeInTheDocument();
    expect(within(unmeasured).getAllByText('Not measured')).toHaveLength(2);
  });

  it('scrolls to the card a coverage link names once the cards are there, as after a reload (S-08)', () => {
    const scrolled: Element[] = [];
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this);
    };
    window.history.replaceState(null, '', '/strategy#objective-okr-speed');
    try {
      render(<StrategyPage />);
      expect(scrolled).toEqual([card('Qualify faster')]);
    } finally {
      Element.prototype.scrollIntoView = original;
      window.history.replaceState(null, '', '/');
    }
  });

  it('says so when there are no objectives', () => {
    useStore.setState({ objectives: [] });
    render(<StrategyPage />);
    expect(screen.getByText('No objectives yet.')).toBeInTheDocument();
  });

  it('adds an objective with two key results, once on a double submit, and lists both with progress', async () => {
    const user = userEvent.setup();
    render(<StrategyPage />);

    await user.click(screen.getByRole('button', { name: 'Add Objective' }));
    const dialog = screen.getByRole('dialog', { name: 'New Objective' });
    await fill(dialog, /^Title/, 'Grow circular-economy sales');
    await fill(dialog, 'Period', '2027');
    await user.click(within(dialog).getByRole('button', { name: 'Add Key Result' }));
    await user.click(within(dialog).getByRole('button', { name: 'Add Key Result' }));
    const first = within(dialog).getByRole('group', { name: 'Key result 1' });
    await fill(first, /^Title/, 'Recycled-content sales');
    await fill(first, 'Unit', '%');
    await fill(first, 'Baseline', '8');
    await fill(first, 'Target', '25');
    await fill(first, 'Current', '14');
    await fill(within(dialog).getByRole('group', { name: 'Key result 2' }), /^Title/, 'Certified grades');
    // Two clicks before the first save's validation settles, as a held-down Enter sends them.
    const save = within(dialog).getByRole('button', { name: 'Add Objective' });
    fireEvent.click(save);
    fireEvent.click(save);

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(useStore.getState().objectives.map((o) => o.title)).toEqual([
      'Win in vehicle electrification',
      'Qualify faster',
      'Grow circular-economy sales',
    ]);
    const added = card('Grow circular-economy sales');
    const results = within(added).getByRole('list', { name: 'Key results of Grow circular-economy sales' });
    expect(within(results).getByText('8 → 25 % · Current 14')).toBeInTheDocument();
    // (14 − 8) / (25 − 8) = 35%; the second result has no numbers.
    expect(within(results).getByText('35%')).toBeInTheDocument();
    expect(within(results).getByText('No target')).toBeInTheDocument();
    expect(within(added).getByText('1 of 2 key results measured')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Objective' })).toHaveFocus();

    await settle();
    expect((await localStorageDAL.objectives.list()).map((o) => o.title)).toEqual([
      'Win in vehicle electrification',
      'Qualify faster',
      'Grow circular-economy sales',
    ]);
  });

  it("refuses a title another objective already has, whatever its case, but keeps an edit's own title", async () => {
    const user = userEvent.setup();
    render(<StrategyPage />);

    await user.click(screen.getByRole('button', { name: 'Add Objective' }));
    const dialog = screen.getByRole('dialog', { name: 'New Objective' });
    await fill(dialog, /^Title/, 'qualify FASTER ');
    await user.click(within(dialog).getByRole('button', { name: 'Add Objective' }));
    expect(await within(dialog).findByText('Another objective has this title')).toBeInTheDocument();
    expect(useStore.getState().objectives).toHaveLength(2);
    await fill(dialog, /^Title/, 'Qualify much faster');
    await user.click(within(dialog).getByRole('button', { name: 'Add Objective' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(useStore.getState().objectives).toHaveLength(3);

    await user.click(screen.getByRole('button', { name: 'Edit Qualify faster' }));
    const edit = screen.getByRole('dialog', { name: 'Edit Objective' });
    await fill(edit, 'Owner', 'Sam Ortiz');
    await user.click(within(edit).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(useStore.getState().objectives.find((o) => o.id === 'okr-speed')?.owner).toBe('Sam Ortiz');
  });

  it('asks before Escape or Cancel throws away a filled objective form (A-33)', async () => {
    const user = userEvent.setup();
    render(<StrategyPage />);

    await user.click(screen.getByRole('button', { name: 'Add Objective' }));
    const dialog = screen.getByRole('dialog', { name: 'New Objective' });
    await fill(dialog, /^Title/, 'Grow in medical devices');
    await user.keyboard('{Escape}');

    const ask = screen.getByRole('alertdialog', { name: 'Discard your changes?' });
    await user.click(within(ask).getByRole('button', { name: 'Keep editing' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(within(screen.getByRole('dialog', { name: 'New Objective' })).getAllByLabelText(/^Title/)[0]).toHaveValue(
      'Grow in medical devices',
    );
    await waitFor(() => expect(within(dialog).getAllByLabelText(/^Title/)[0]).toHaveFocus());

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    const discard = within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Discard' });
    // A confirm that throws work away looks like it (A-37).
    expect(discard).toHaveClass('bg-destructive');
    await user.click(discard);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(useStore.getState().objectives).toHaveLength(2);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add Objective' })).toHaveFocus());
  });

  it('lets Edit and Delete wrap under a long objective title instead of squeezing it (A-32)', () => {
    render(<StrategyPage />);
    const title = within(card('Win in vehicle electrification')).getByRole('heading', { name: 'Win in vehicle electrification' });
    // The title claims 12rem before the buttons may share its row.
    expect(title.parentElement).toHaveClass('flex-1', 'basis-48');
    expect(title.parentElement!.parentElement).toHaveClass('flex-wrap');
  });

  it('closes an untouched objective form on Escape without asking', async () => {
    const user = userEvent.setup();
    render(<StrategyPage />);
    await user.click(screen.getByRole('button', { name: 'Add Objective' }));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('keeps the dialog open and saves nothing while the title is empty', async () => {
    const user = userEvent.setup();
    render(<StrategyPage />);

    await user.click(screen.getByRole('button', { name: 'Add Objective' }));
    const dialog = screen.getByRole('dialog', { name: 'New Objective' });
    await user.click(within(dialog).getByRole('button', { name: 'Add Key Result' }));
    await user.click(within(dialog).getByRole('button', { name: 'Add Objective' }));

    expect(await within(dialog).findAllByText('Title is required')).toHaveLength(2);
    expect(useStore.getState().objectives).toHaveLength(2);
  });

  it('refuses a number it cannot read instead of saving it as blank', async () => {
    const user = userEvent.setup();
    render(<StrategyPage />);

    await user.click(screen.getByRole('button', { name: 'Edit Win in vehicle electrification' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit Objective' });
    await fill(within(dialog).getByRole('group', { name: 'Key result 1' }), 'Current', '1e');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(await within(dialog).findByText('Enter a number')).toBeInTheDocument();
    expect(useStore.getState().objectives[0]).toBe(ELECTRIFY);
  });

  it('reads thousands commas in a number', async () => {
    const user = userEvent.setup();
    render(<StrategyPage />);

    await user.click(screen.getByRole('button', { name: 'Edit Win in vehicle electrification' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit Objective' });
    await fill(within(dialog).getByRole('group', { name: 'Key result 1' }), 'Target', '1,000');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(useStore.getState().objectives[0]?.keyResults[0]?.target).toBe(1000);
  });

  it('writes nothing when Save finds no change', async () => {
    const user = userEvent.setup();
    const stored = window.localStorage.getItem('prismos-objectives');
    render(<StrategyPage />);

    await user.click(screen.getByRole('button', { name: 'Edit Win in vehicle electrification' }));
    await user.click(within(screen.getByRole('dialog', { name: 'Edit Objective' })).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(useStore.getState().objectives[0]).toBe(ELECTRIFY);
    await settle();
    expect(window.localStorage.getItem('prismos-objectives')).toBe(stored);
  });

  it('moves the bar when an edit changes a current value', async () => {
    const user = userEvent.setup();
    render(<StrategyPage />);

    await user.click(screen.getByRole('button', { name: 'Edit Win in vehicle electrification' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit Objective' });
    await fill(within(dialog).getByRole('group', { name: 'Key result 1' }), 'Current', '2');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const results = within(card('Win in vehicle electrification')).getByRole('list', {
      name: 'Key results of Win in vehicle electrification',
    });
    expect(within(results).getAllByText('Done')).toHaveLength(2);
    // Both key results and the objective.
    expect(within(card('Win in vehicle electrification')).getAllByText('100%')).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Edit Win in vehicle electrification' })).toHaveFocus();
  });

  it('names the linked projects before a delete, and the delete removes their links', async () => {
    const user = userEvent.setup();
    render(<StrategyPage />);

    await user.click(screen.getByRole('button', { name: 'Delete Win in vehicle electrification' }));
    const confirm = screen.getByRole('alertdialog', { name: 'Delete “Win in vehicle electrification”?' });
    expect(within(confirm).getByText('2 projects link to it; their links are removed.')).toBeInTheDocument();
    await user.click(within(confirm).getByRole('button', { name: 'Delete Objective' }));

    await waitFor(() => expect(screen.queryByRole('article', { name: 'Win in vehicle electrification' })).toBeNull());
    await flushQueuedPrismProjectWrites();
    expect(useStore.getState().prismProjects.map((p) => [p.id, p.okrIds])).toEqual([
      ['p-hffr', undefined],
      ['p-glass', ['okr-speed']],
    ]);
    expect(screen.getByRole('button', { name: 'Add Objective' })).toHaveFocus();
  });

  it('gives a role without edit:portfolio-config no Add, Edit or Delete (D-02)', () => {
    useStore.setState({ viewerRole: 'evaluator' });
    onTestFinished(() => useStore.setState({ viewerRole: null }));
    render(<StrategyPage />);
    expect(card('Win in vehicle electrification')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add Objective' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^(Edit|Delete) / })).toBeNull();
    expect(screen.getByLabelText('Incremental (%)')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });
});
