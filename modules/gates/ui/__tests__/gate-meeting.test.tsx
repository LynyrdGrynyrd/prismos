import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { resetPrismProjectWriteQueueForTests } from '@/modules/projects/state';
import { GateReviewForm } from '../GateReviewForm';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() } }));

const { recordGateDecision } = useStore.getState();
const RATIONALE = 'Trials passed and the pilot batch is in spec.';

/** In development after Gate 3: this review decides Gate 4. */
const project = makeProject();

beforeEach(() => {
  localStorage.clear();
  const { portfolioSettings } = useStore.getState();
  useStore.setState({
    recordGateDecision,
    gateReviews: [],
    prismProjects: [project],
    portfolioSettings: {
      ...portfolioSettings,
      gateTemplates: { '4': { mustMeet: ['Trials passed', 'Pilot in spec'], shouldMeet: ['Margin target met', 'Plant trial scheduled'] } },
    },
  });
  // jsdom has no layout, so nothing to scroll.
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => resetPrismProjectWriteQueueForTests());

/** Puts the text in at once; a keystroke at a time is slow in jsdom. */
const fill = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const show = () => render(<GateReviewForm projectId={project.id} gateNumber={4} />);
const answer = (criterion: string, value: 'Yes' | 'No') =>
  userEvent.click(within(screen.getByRole('radiogroup', { name: criterion })).getByRole('radio', { name: value }));
const decide = (name: string) =>
  userEvent.click(within(screen.getByRole('radiogroup', { name: /^Gate decision/ })).getByRole('radio', { name }));
const explain = async () => fill(screen.getByLabelText(/^Rationale/), RATIONALE);
const nextGate = async () => fill(screen.getByLabelText(/^Next gate date/), '2027-06-01');
const record = () => userEvent.click(screen.getByRole('button', { name: 'Record Review' }));
const recorded = () => useStore.getState().gateReviews;

describe('the gate criteria', () => {
  // The whole form with every part open and every error shown: slow in jsdom.
  it('has no accessibility violations', { timeout: 30_000 }, async () => {
    const { container } = show();
    await decide('Conditional Go');
    await record();
    for (const details of container.querySelectorAll('details')) details.open = true;
    expect(await axe(container)).toHaveNoViolations();
  });

  it("asks the gate's own must-meets and should-meets, and stores what was answered", async () => {
    show();
    await userEvent.click(screen.getByRole('button', { name: 'All met' }));
    await userEvent.click(within(screen.getByRole('toolbar', { name: 'Margin target met' })).getByRole('button', { name: 'Score 7 of 10' }));
    await decide('Go');
    await explain();
    await nextGate();
    await record();

    expect(recorded()[0]).toMatchObject({
      decision: 'go',
      mustMeet: [{ criterion: 'Trials passed', met: true }, { criterion: 'Pilot in spec', met: true }],
      shouldMeet: [{ criterion: 'Margin target met', score: 7 }, { criterion: 'Plant trial scheduled', unanswered: true }],
    });
  });

  it('clears a should-meet score when it is clicked again', async () => {
    show();
    const seven = within(screen.getByRole('toolbar', { name: 'Margin target met' })).getByRole('button', { name: 'Score 7 of 10' });
    await userEvent.click(seven);
    expect(seven).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(seven);
    expect(seven).toHaveAttribute('aria-pressed', 'false');
  });

  it('asks Yes or No for a should-meet that states a threshold, blocks nothing on a No, and takes it back on a second click', async () => {
    const { portfolioSettings } = useStore.getState();
    useStore.setState({
      portfolioSettings: { ...portfolioSettings, gateTemplates: { '4': { mustMeet: [], shouldMeet: ['Margin target met', 'MRL ≥ 4', 'PRISM score ≥ 65'] } } },
    });
    show();
    expect(screen.queryByRole('toolbar', { name: 'MRL ≥ 4' })).toBeNull();
    await answer('PRISM score ≥ 65', 'Yes');
    await answer('PRISM score ≥ 65', 'Yes');
    await answer('MRL ≥ 4', 'No');
    await decide('Go');
    await explain();
    await nextGate();
    await record();
    expect(recorded()[0]).toMatchObject({ decision: 'go', shouldMeet: [{ criterion: 'Margin target met', unanswered: true }, { criterion: 'MRL ≥ 4', met: false }, { criterion: 'PRISM score ≥ 65', unanswered: true }] });
  });

  it('shows the project page’s own list of signals beside the numbers', async () => {
    useStore.setState({ prismProjects: [{ ...project, trl: 6, mrl: 4, status: 'red-flag' }], isGateReviewsHydrated: true });
    show();
    const panel = within(screen.getByRole('region', { name: 'At Gate 4' }));
    expect(panel.getAllByRole('listitem').map((line) => line.textContent)).toEqual(['Red flag', 'MRL lags TRL by 2']);
  });

  it('takes Go away on a No, says why, and records a Conditional Go with a condition', async () => {
    show();
    await decide('Go');
    await userEvent.click(screen.getByRole('button', { name: 'All met' }));
    await answer('Pilot in spec', 'No');

    const go = screen.getByRole('radio', { name: 'Go' });
    expect(go).toBeDisabled();
    expect(go).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText(/“Pilot in spec” is No\. Choose Conditional Go with a condition, Hold, Recycle or Kill\./)).toBeInTheDocument();

    await decide('Conditional Go');
    await explain();
    fill(screen.getByLabelText(/^Condition/), 'Second pilot batch in spec');
    fill(screen.getByLabelText(/^Owner/), 'Ingrid');
    fill(screen.getByLabelText(/^Due date/), '2027-01-31');
    await nextGate();
    await record();
    expect(recorded()[0]).toMatchObject({
      decision: 'conditional-go',
      mustMeet: [{ criterion: 'Trials passed', met: true }, { criterion: 'Pilot in spec', met: false }],
    });
  });

  it('gives Go back once the No turns to Yes', async () => {
    show();
    await answer('Pilot in spec', 'No');
    expect(screen.getByRole('radio', { name: 'Go' })).toBeDisabled();
    await answer('Pilot in spec', 'Yes');
    expect(screen.getByRole('radio', { name: 'Go' })).toBeEnabled();
  });

  it('will not record a Go over a must-meet nobody answered', async () => {
    show();
    await answer('Trials passed', 'Yes');
    await decide('Go');
    await explain();
    await nextGate();
    await record();

    expect(screen.getByText('Answer Yes or No to each must-meet')).toBeInTheDocument();
    expect(within(screen.getByRole('radiogroup', { name: 'Pilot in spec' })).getByRole('radio', { name: 'Yes' })).toHaveFocus();
    expect(recorded()).toEqual([]);
  });
});

describe('a condition nobody pressed Add for', () => {
  const start = async () => {
    show();
    await userEvent.click(screen.getByRole('button', { name: 'All met' }));
    await decide('Conditional Go');
    await explain();
    await nextGate();
  };

  it('counts once it is typed in full', async () => {
    await start();
    fill(screen.getByLabelText(/^Condition/), 'Feedstock contract signed');
    fill(screen.getByLabelText(/^Owner/), 'Ingrid');
    fill(screen.getByLabelText(/^Due date/), '2027-01-31');
    await record();
    expect(recorded()[0]?.conditions).toMatchObject([{ text: 'Feedstock contract signed', owner: 'Ingrid', dueDate: '2027-01-31' }]);
  });

  it('is an error on the field that is missing while it is half typed', async () => {
    await start();
    fill(screen.getByLabelText(/^Condition/), 'Feedstock contract signed');
    fill(screen.getByLabelText(/^Due date/), '2027-01-31');
    await record();
    expect(screen.getByLabelText(/^Owner/)).toHaveAccessibleDescription('Name an owner');
    expect(screen.getByLabelText(/^Owner/)).toHaveFocus();
    expect(recorded()).toEqual([]);
  });
});

describe('an attendee nobody pressed Add for', () => {
  it('is recorded when typed in full, and opens its section when it is not', async () => {
    show();
    await decide('Hold');
    await explain();
    const name = screen.getByLabelText('Name');
    fill(name, 'B. Gatekeeper');
    name.closest('details')!.open = false;
    await record();
    expect(screen.getByLabelText('Role')).toHaveFocus();
    expect(name.closest('details')!.open).toBe(true);

    fill(screen.getByLabelText('Role'), 'Sponsor');
    await record();
    expect(recorded()[0]?.attendees).toMatchObject([{ name: 'B. Gatekeeper', role: 'Sponsor' }]);
  });
});

describe('recording with errors', () => {
  it('scrolls to and focuses the first, in the order of the form', async () => {
    show();
    await record();
    expect(recorded()).toEqual([]);
    const first = within(screen.getByRole('radiogroup', { name: /^Gate decision/ })).getByRole('radio', { name: 'Go' });
    await waitFor(() => expect(first).toHaveFocus());
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toEqual(['Choose a decision', 'Rationale is required']);

    await decide('Hold');
    expect(screen.queryByText('Choose a decision')).toBeNull();
    await record();
    expect(screen.getByLabelText(/^Rationale/)).toHaveFocus();
  });

  it('keeps a field the next choice reveals free of errors until it is tried', async () => {
    show();
    await record();
    await decide('Conditional Go');
    expect(screen.queryByText('Add at least one condition')).toBeNull();
    expect(screen.queryByText('Next gate date is required')).toBeNull();
  });
});

describe('the order of the meeting', () => {
  it('goes from the numbers and risks through the criteria to the decision, its reasons and the date', async () => {
    const risks = [{ id: 'r1', title: 'Feedstock', category: 'technical' as const, likelihood: 'high' as const, impact: 'high' as const, status: 'open' as const, createdAt: '2026-12-01T00:00:00.000Z' }];
    useStore.setState({ prismProjects: [{ ...project, risks }] });
    show();
    await decide('Conditional Go');
    const inOrder = [
      screen.getByRole('region', { name: 'At Gate 4' }),
      screen.getByRole('region', { name: '1 open high risk' }),
      screen.getByRole('group', { name: 'Must meet' }),
      screen.getByRole('group', { name: 'Should meet' }),
      screen.getByRole('radiogroup', { name: /^Gate decision/ }),
      screen.getByLabelText(/^Rationale/),
      screen.getByLabelText(/^Condition/),
      screen.getByLabelText(/^Next gate date/),
      screen.getByText('Deliverables'),
    ];
    for (const [i, element] of inOrder.slice(1).entries()) {
      expect(inOrder[i]!.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING, String(i)).toBeTruthy();
    }
  });

  it('says how much of each list below is filled in, and names a required deliverable left open', async () => {
    show();
    const summary = (title: string) => screen.getByText(title).closest('summary');
    expect(summary('Deliverables')).toHaveTextContent('0 of 4 complete');
    expect(summary('Supply and Vulnerability')).toHaveTextContent('0 of 7 answered');
    expect(summary('Eco-design')).toHaveTextContent('0 of 7 answered');
    expect(summary('Attendees and Sign-Off')).toHaveTextContent('None');
    expect(screen.getByText('Required deliverables open: Validated prototype, Test plan, Market launch plan, Updated financial projections.')).toBeInTheDocument();

    for (const box of screen.getAllByRole('checkbox')) await userEvent.click(box);
    expect(summary('Deliverables')).toHaveTextContent('4 of 4 complete');
    expect(screen.queryByText(/^Required deliverables open/)).toBeNull();
  });

  it('marks what is required for the eye and for a screen reader', async () => {
    show();
    await decide('Conditional Go');
    for (const name of [/^Rationale/, /^Next gate date/, /^Review Date/, /^Condition/, /^Owner/, /^Due date/]) {
      const field = screen.getByLabelText(name);
      expect(field).toHaveAttribute('aria-required', 'true');
      expect((field as HTMLInputElement).labels?.[0]).toHaveTextContent('*');
    }
    expect(screen.getByRole('radiogroup', { name: /^Gate decision/ })).toHaveAttribute('aria-required', 'true');
  });
});

it('offers the printed page of the decision just recorded', async () => {
  const onClose = vi.fn();
  render(<GateReviewForm projectId={project.id} gateNumber={4} onClose={onClose} />);
  await decide('Hold');
  await explain();
  await record();

  const [message, options] = vi.mocked(toast.success).mock.lastCall!;
  expect(message).toBe('Gate 4: Hold. Project on hold.');
  render((options as { action: ReactElement }).action);
  expect(screen.getByRole('link', { name: 'Print' })).toHaveAttribute('href', `/pipeline/${project.id}/one-pager?review=${recorded()[0]!.id}`);
  expect(onClose).toHaveBeenCalledOnce();
});

it("puts today's ECV beside the gate's, with the reason they differ", () => {
  useStore.setState({ prismProjects: [{ ...project, financials: { ...project.financials, discountRate: 0 } }] });
  show();
  const numbers = within(screen.getByRole('region', { name: 'At Gate 4' }));
  expect(numbers.getByText('ECV today').nextSibling).toHaveTextContent('$1.1M');
  expect(numbers.getByText('ECV (Gate 4)').nextSibling).toHaveTextContent('$2.7M');
  expect(numbers.getByText(/^\$1\.1M today\. \$2\.7M at Gate 4, once Development has succeeded/)).toBeInTheDocument();
});

it('answers a threshold with the number the project holds, and a measured No rules out Go', async () => {
  const { portfolioSettings } = useStore.getState();
  useStore.setState({
    prismProjects: [{ ...project, mrl: 3 }],
    portfolioSettings: { ...portfolioSettings, gateTemplates: { '4': { mustMeet: ['Pilot in spec', 'MRL ≥ 4'], shouldMeet: ['ECV > $0', 'PRISM score ≥ 65'] } } },
  });
  show();
  // The PRISM card is empty, so that one is still a person's to answer.
  expect(screen.getByRole('radiogroup', { name: 'PRISM score ≥ 65' })).toBeInTheDocument();
  expect(screen.queryByRole('radiogroup', { name: 'MRL ≥ 4' })).toBeNull();
  expect(screen.getByText('MRL ≥ 4').parentElement).toHaveTextContent(/^MRL ≥ 43No$/);

  await userEvent.click(screen.getByRole('button', { name: 'All met' }));
  expect(screen.getByRole('radio', { name: 'Go' })).toBeDisabled();
  await decide('Kill');
  await userEvent.click(screen.getByRole('radio', { name: 'Technical' }));
  await explain();
  await record();
  expect(recorded()[0]).toMatchObject({
    mustMeet: [{ criterion: 'Pilot in spec', met: true }, { criterion: 'MRL ≥ 4', met: false }],
    shouldMeet: [{ criterion: 'ECV > $0', met: true }, { criterion: 'PRISM score ≥ 65', unanswered: true }],
  });
});

it('has the browser ask before a refresh loses what was typed, and not before', async () => {
  show();
  const leave = () => {
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  };
  expect(leave()).toBe(false);
  await explain();
  expect(leave()).toBe(true);
  fill(screen.getByLabelText(/^Rationale/), '');
  expect(leave()).toBe(false);
});

it('keeps the text but takes no decision once someone else has decided the gate', async () => {
  show();
  await userEvent.click(screen.getByRole('button', { name: 'All met' }));
  await decide('Go');
  await explain();
  await nextGate();

  // Another tab, or a colleague, records first.
  act(() => {
    const review = { projectId: project.id, gateNumber: 4, reviewDate: '2026-12-24', attendees: [], deliverables: [], mustMeet: [], shouldMeet: [], decision: 'go' as const, rationale: RATIONALE, recordedBy: 'Ann' };
    useStore.getState().recordGateDecision(review);
  });
  expect(screen.getByRole('alert')).toHaveTextContent('Gate 4 was decided while this form was open: Go, by Ann. This review cannot be recorded.');
  expect(screen.getByRole('button', { name: 'Record Review' })).toBeDisabled();
  expect(screen.getByLabelText(/^Rationale/)).toHaveValue(RATIONALE);
  expect(recorded()).toHaveLength(1);
});

describe('a review begun before the meeting', () => {
  const begin = async () => {
    const first = show();
    await userEvent.click(screen.getByRole('button', { name: 'All met' }));
    await decide('Go');
    await explain();
    await nextGate();
    first.unmount();
  };
  const rationale = () => screen.getByLabelText<HTMLTextAreaElement>(/^Rationale/).value;
  afterEach(() => vi.useRealTimers());

  it('opens as it was left, on the day of the meeting, and is gone once recorded', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-20T12:00:00') });
    await begin();
    vi.setSystemTime(new Date('2026-12-24T12:00:00'));
    const second = show();
    expect(rationale()).toBe(RATIONALE);
    await record();
    expect(recorded()).toMatchObject([{ decision: 'go', rationale: RATIONALE, reviewDate: '2026-12-24' }]);
    second.unmount();

    useStore.setState({ prismProjects: [project], gateReviews: [] });
    show();
    expect(rationale()).toBe('');
  });

  it('is measured again: a Go is off once the number no longer meets the bar', async () => {
    const { portfolioSettings } = useStore.getState();
    useStore.setState({
      prismProjects: [{ ...project, mrl: 4 }],
      portfolioSettings: { ...portfolioSettings, gateTemplates: { '4': { mustMeet: ['Pilot in spec', 'MRL ≥ 4'], shouldMeet: [] } } },
    });
    await begin();
    useStore.setState({ prismProjects: [{ ...project, mrl: 3 }] });
    show();
    expect(rationale()).toBe(RATIONALE);
    expect(screen.getByRole('radio', { name: 'Go' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Go' })).toHaveAttribute('aria-checked', 'false');
  });

  it('says nothing for a person: what the app had filled in is filled in anew', async () => {
    const { portfolioSettings } = useStore.getState();
    useStore.setState({
      prismProjects: [{ ...project, mrl: 4, lcaStatus: 'preliminary' }],
      portfolioSettings: { ...portfolioSettings, gateTemplates: { '4': { mustMeet: ['Pilot in spec'], shouldMeet: ['MRL ≥ 4'] } } },
    });
    const first = show();
    await decide('Hold');
    await explain();
    first.unmount();
    // A colleague updates the LCA status and clears the MRL, so nothing measures that one now.
    const { mrl: _mrl, ...unmeasured } = project;
    useStore.setState({ prismProjects: [{ ...unmeasured, lcaStatus: 'full' }] });
    show();
    await record();
    expect(recorded()).toMatchObject([{ rationale: RATIONALE, shouldMeet: [{ criterion: 'MRL ≥ 4', unanswered: true }] }]);
    expect(useStore.getState().prismProjects[0]!.lcaStatus).toBe('full');
  });

  it('is not offered once the gate was decided, nor to another member of this browser', async () => {
    useStore.setState({ viewer: { id: 'ann', name: 'Ann' } });
    onTestFinished(() => useStore.setState({ viewer: null }));
    await begin();
    act(() => useStore.setState({ viewer: { id: 'ben', name: 'Ben' } }));
    const { unmount } = show();
    expect(rationale()).toBe('');
    unmount();

    act(() => useStore.setState({ viewer: { id: 'ann', name: 'Ann' }, gateReviews: [{ id: 'later', projectId: project.id, gateNumber: 4, reviewDate: '2026-12-24', attendees: [], deliverables: [], mustMeet: [], shouldMeet: [], decision: 'hold', rationale: RATIONALE, createdAt: '2026-12-24T00:00:00.000Z', updatedAt: '2026-12-24T00:00:00.000Z' }] }));
    show();
    expect(rationale()).toBe('');
  });

  it.each(['not json', '[]', '{"proj-1":{"gate":4}}'])('starts afresh over a kept copy that does not read: %s', (stored) => {
    localStorage.setItem('prismos-gate-drafts', stored);
    show();
    expect(rationale()).toBe('');
  });
});
