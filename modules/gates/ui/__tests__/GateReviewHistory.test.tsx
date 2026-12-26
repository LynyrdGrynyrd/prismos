import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { MATERIALS_GATE_REVIEWS } from '@/composition/demo/demo-materials';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { GateReviewHistory } from '../GateReviewHistory';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';

function review(overrides: Partial<GateReviewRecord> = {}): GateReviewRecord {
  return {
    id: `gr-${Math.random().toString(36).slice(2, 8)}`,
    projectId: 'p1',
    gateNumber: 3,
    reviewDate: '2026-04-15',
    attendees: [],
    deliverables: [],
    mustMeet: [],
    shouldMeet: [],
    decision: 'go',
    rationale: 'Solid go decision after review.',
    createdAt: '2026-04-15T00:00:00.000Z',
    updatedAt: '2026-04-15T00:00:00.000Z',
    ...overrides,
  };
}

function setReviews(reviews: GateReviewRecord[], hydrated = true) {
  useStore.setState({
    gateReviews: reviews,
    isGateReviewsHydrated: hydrated,
    loadGateReviews: vi.fn(),
  });
}

describe('GateReviewHistory', () => {
  beforeEach(() => {
    useStore.setState({ gateReviews: [], isGateReviewsHydrated: false });
  });

  it('shows loading state when reviews not yet hydrated', () => {
    setReviews([], false);
    render(<GateReviewHistory projectId="p1" />);
    expect(screen.getByText(/Loading gate reviews/i)).toBeInTheDocument();
  });

  it('triggers loadGateReviews on mount when not hydrated', () => {
    const loadFn = vi.fn();
    useStore.setState({
      gateReviews: [],
      isGateReviewsHydrated: false,
      loadGateReviews: loadFn,
    });
    render(<GateReviewHistory projectId="p1" />);
    expect(loadFn).toHaveBeenCalled();
  });

  it('shows empty state when hydrated but no reviews exist', () => {
    setReviews([]);
    render(<GateReviewHistory projectId="p1" />);
    expect(screen.getByText(/No gate reviews recorded yet/i)).toBeInTheDocument();
  });

  it('filters reviews by projectId (hides reviews for other projects)', () => {
    setReviews([
      review({ id: 'mine', projectId: 'p1', rationale: 'Mine' }),
      review({ id: 'theirs', projectId: 'p2', rationale: 'Theirs' }),
    ]);
    render(<GateReviewHistory projectId="p1" />);
    expect(screen.getByText('Mine')).toBeInTheDocument();
    expect(screen.queryByText('Theirs')).toBeNull();
  });

  it('sorts reviews newest-first by reviewDate', () => {
    setReviews([
      review({ id: 'old', reviewDate: '2026-01-01', rationale: 'Older review entry.' }),
      review({ id: 'new', reviewDate: '2026-04-01', rationale: 'Newer review entry.' }),
    ]);
    render(<GateReviewHistory projectId="p1" />);
    const list = screen.getByRole('list', { name: /gate review history/i });
    const items = within(list).getAllByRole('listitem');
    expect(items[0]!.textContent).toMatch(/Newer review entry/);
    expect(items[1]!.textContent).toMatch(/Older review entry/);
  });

  it('renders all 4 decision types with correct labels', () => {
    setReviews([
      review({ decision: 'go', rationale: 'go review one' }),
      review({ decision: 'kill', rationale: 'kill review two' }),
      review({ decision: 'hold', rationale: 'hold review three' }),
      review({ decision: 'recycle', rationale: 'recycle review four' }),
    ]);
    render(<GateReviewHistory projectId="p1" />);
    expect(screen.getByText('Go')).toBeInTheDocument();
    expect(screen.getByText('Kill')).toBeInTheDocument();
    expect(screen.getByText('Hold')).toBeInTheDocument();
    expect(screen.getByText('Recycle')).toBeInTheDocument();
  });

  it('says why a Kill was made, when the review holds it', () => {
    setReviews([review({ decision: 'kill', after: { stage: 'development', gateNumber: 3, status: 'killed', killReason: 'licensed-out' } })]);
    render(<GateReviewHistory projectId="p1" />);
    expect(screen.getByText('Kill: licensed out')).toBeInTheDocument();
  });

  it('truncates long rationales and shows full text when expanded', () => {
    const longRationale = 'A'.repeat(200);
    setReviews([review({ rationale: longRationale })]);
    render(<GateReviewHistory projectId="p1" />);

    expect(screen.getByText(/A{120}\.\.\./)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /expand review details/i }));

    expect(screen.getByText(longRationale)).toBeInTheDocument();
  });

  it('shows deliverables and minutes only when expanded', () => {
    setReviews([
      review({
        rationale: 'rationale text',
        deliverables: [
          { id: 'd1', label: 'VoC research', required: true, complete: true },
          { id: 'd2', label: 'Risk plan', required: true, complete: false },
        ],
        minutesSummary: 'Discussed mitigations',
      }),
    ]);
    render(<GateReviewHistory projectId="p1" />);

    expect(screen.queryByText('VoC research')).toBeNull();
    expect(screen.queryByText(/Discussed mitigations/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /expand review details/i }));

    expect(screen.getByText('VoC research')).toBeInTheDocument();
    expect(screen.getByText('Risk plan')).toBeInTheDocument();
    expect(screen.getByText(/Discussed mitigations/)).toBeInTheDocument();
  });

  it('links each review to its own printed page', () => {
    setReviews([review({ id: 'g 3', gateNumber: 3, reviewDate: '2026-04-15' }), review({ id: 'g4', gateNumber: 4, reviewDate: '2026-08-12' })]);
    render(<GateReviewHistory projectId="p1" />);
    expect(screen.getAllByRole('link').map((link) => [link.getAttribute('aria-label'), link.getAttribute('href')])).toEqual([
      ['Print the Gate 4 review of Aug 12, 2026', '/pipeline/p1/one-pager?review=g4'],
      ['Print the Gate 3 review of Apr 15, 2026', '/pipeline/p1/one-pager?review=g%203'],
    ]);
  });

  it('shows the criteria as answered when expanded', () => {
    setReviews([review({ mustMeet: [{ criterion: 'Trials passed', met: false }], shouldMeet: [{ criterion: 'Margin target met', score: 7 }] })]);
    render(<GateReviewHistory projectId="p1" />);
    fireEvent.click(screen.getByRole('button', { name: /expand review details/i }));
    expect(within(screen.getByRole('list', { name: 'Must meet' })).getByRole('listitem')).toHaveTextContent('Trials passedNo');
    expect(within(screen.getByRole('list', { name: 'Should meet' })).getByRole('listitem')).toHaveTextContent('Margin target met7 of 10');
  });

  it('renders deliverables progress badge "X/Y deliverables" in collapsed header', () => {
    setReviews([
      review({
        deliverables: [
          { id: 'd1', label: 'A', required: true, complete: true },
          { id: 'd2', label: 'B', required: true, complete: false },
          { id: 'd3', label: 'C', required: true, complete: true },
        ],
      }),
    ]);
    render(<GateReviewHistory projectId="p1" />);
    expect(screen.getByLabelText(/2 of 3 deliverables complete/i)).toBeInTheDocument();
    expect(screen.getByText(/2\/3 deliverables/)).toBeInTheDocument();
  });

  it('renders sign-off badge "X/Y signed" when attendees exist', () => {
    setReviews([
      review({
        attendees: [
          { id: 'a1', name: 'Alex', role: 'Sponsor', signedOff: true },
          { id: 'a2', name: 'Beth', role: 'Reviewer', signedOff: false },
        ],
      }),
    ]);
    render(<GateReviewHistory projectId="p1" />);
    expect(screen.getByLabelText(/1 of 2 attendees signed off/i)).toBeInTheDocument();
    expect(screen.getByText(/1\/2 signed/)).toBeInTheDocument();
  });

  it('leaves the sign-offs and conditions of a role that may not change them closed', () => {
    setReviews([
      review({
        decision: 'conditional-go',
        attendees: [{ id: 'a1', name: 'Alex', role: 'Sponsor', signedOff: false }],
        conditions: [{ id: 'c1', text: 'Supply contract signed', owner: 'Ana', dueDate: '2027-01-31' }],
      }),
    ]);
    render(<GateReviewHistory projectId="p1" />);
    fireEvent.click(screen.getByRole('button', { name: /expand review details/i }));
    const controls = () => [screen.queryByRole('button', { name: /^Mark met/ }) !== null, screen.getByRole<HTMLButtonElement>('checkbox', { name: 'Alex sign-off' }).disabled];
    act(() => useStore.setState({ viewerRole: 'evaluator' }));
    expect(controls()).toEqual([false, true]);
    act(() => useStore.setState({ viewerRole: null }));
    expect(controls()).toEqual([true, false]);
  });

  it('shows the attendees and who has signed in expanded view', () => {
    setReviews([
      review({
        attendees: [
          { id: 'a1', name: 'Alex Reviewer', role: 'Sponsor', signedOff: true },
          { id: 'a2', name: 'Beth Reviewer', role: 'PM', signedOff: false },
        ],
      }),
    ]);
    render(<GateReviewHistory projectId="p1" />);

    expect(screen.queryByText('Alex Reviewer')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /expand review details/i }));

    expect(screen.getByText('Alex Reviewer')).toBeInTheDocument();
    expect(screen.getByText('Beth Reviewer')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Alex Reviewer sign-off' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Beth Reviewer sign-off' })).not.toBeChecked();
  });

  it('does NOT render deliverables/sign-off badges when both arrays empty', () => {
    setReviews([review({ attendees: [], deliverables: [] })]);
    render(<GateReviewHistory projectId="p1" />);
    expect(screen.queryByText(/deliverables/)).toBeNull();
    expect(screen.queryByText(/signed/)).toBeNull();
  });

  it("lists the HFFR nylon project's Gate 3 and Gate 4 decisions from the demo", async () => {
    setReviews(MATERIALS_GATE_REVIEWS);
    const { container } = render(<GateReviewHistory projectId="proj-hffr-pa6" />);

    expect(screen.getByText('Gate 3')).toBeInTheDocument();
    expect(screen.getByText('Gate 4')).toBeInTheDocument();
    expect(screen.getByText(/Glow-wire performance is the main technical risk/)).toBeInTheDocument();
    expect(screen.getByText(/Rev C passed glow-wire/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('shows a review on its own date west of UTC', () => {
    vi.stubEnv('TZ', 'America/New_York');
    try {
      setReviews([review({ reviewDate: '2026-02-24' })]);
      render(<GateReviewHistory projectId="p1" />);
      expect(screen.getByText('Feb 24, 2026')).toBeInTheDocument();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  describe('Conditions', () => {
    const plantTrial = {
      id: 'c1', text: 'Plant trial at the converter', owner: 'Priya', dueDate: '2026-09-30',
      qualificationLink: { customerQualificationId: 'cq-1', stage: 'plant-trial' as const },
    };
    const contract = { id: 'c2', text: 'Feedstock contract signed', owner: 'Ingrid', dueDate: '2027-01-31' };

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-12-10T12:00:00Z'));
      useStore.setState({
        prismProjects: [makeProject({ id: 'p1', customerQualifications: [{ id: 'cq-1', customer: 'Converter', stage: 'lab-trial', trials: [] }] })],
      });
    });
    afterEach(() => vi.useRealTimers());

    it('lists each condition with its status in words, and what meets a linked one', async () => {
      setReviews([review({ decision: 'conditional-go', conditions: [plantTrial, contract, { ...contract, id: 'c3', text: 'Odor panel passed', metAt: '2026-11-02T09:00:00.000Z' }] })]);
      const { container } = render(<GateReviewHistory projectId="p1" />);

      const list = screen.getByRole('list', { name: 'Conditions' });
      const items = within(list).getAllByRole('listitem');
      expect(items.map((item) => item.textContent)).toEqual([
        expect.stringMatching(/Overdue.*Plant trial at the converter.*Priya.*Met when Converter reaches Plant Trial/),
        expect.stringMatching(/Open.*Feedstock contract signed.*Ingrid/),
        expect.stringMatching(/Met.*Odor panel passed/),
      ]);
      expect(await axe(container)).toHaveNoViolations();
    });

    it('offers Mark met on an open condition that no customer stage meets', () => {
      const markGateConditionMet = vi.fn();
      setReviews([review({ id: 'g3', decision: 'conditional-go', conditions: [plantTrial, contract] })]);
      useStore.setState({ markGateConditionMet });
      render(<GateReviewHistory projectId="p1" />);

      expect(screen.getAllByRole('button', { name: /^Mark met/ })).toHaveLength(1);
      fireEvent.click(screen.getByRole('button', { name: 'Mark met: Feedstock contract signed' }));
      expect(markGateConditionMet).toHaveBeenCalledExactlyOnceWith('g3', 'c2');
    });

    it('shows a condition restated at a later gate as carried there, with no Mark met', () => {
      setReviews([
        review({ id: 'g3', decision: 'conditional-go', conditions: [contract] }),
        review({ id: 'g4', gateNumber: 4, reviewDate: '2026-11-01', createdAt: '2026-11-01T00:00:00.000Z', decision: 'conditional-go', conditions: [{ ...contract, dueDate: '2027-03-31' }] }),
      ]);
      render(<GateReviewHistory projectId="p1" />);

      const gate3 = screen.getAllByRole('listitem').find((item) => item.textContent?.startsWith('Gate 3'))!;
      expect(within(gate3).getByRole('list', { name: 'Conditions' })).toHaveTextContent('Restated at Gate 4');
      expect(within(gate3).queryByRole('button', { name: /^Mark met/ })).toBeNull();
      expect(screen.getAllByRole('button', { name: /^Mark met/ })).toHaveLength(1);
    });
  });

  describe('Undo decision', () => {
    const before = { stage: 'development', gateNumber: 3, status: 'active' } as const;
    const after = { stage: 'testing', gateNumber: 4, status: 'active' } as const;

    function renderUndo(reviews: GateReviewRecord[], disabled = false) {
      const deleteGateReview = vi.fn(() => true);
      setReviews(reviews);
      useStore.setState({ deleteGateReview });
      const view = render(<GateReviewHistory projectId="p1" disabled={disabled} />);
      return { deleteGateReview, ...view };
    }

    it('offers Undo on the latest decision only, and only when it recorded where the project stood', () => {
      renderUndo([
        review({ id: 'older', gateNumber: 3, before, after, createdAt: '2026-04-01T00:00:00.000Z' }),
        review({ id: 'latest', gateNumber: 4, before: after, after, createdAt: '2026-05-01T00:00:00.000Z' }),
      ]);
      expect(screen.getAllByRole('button', { name: 'Undo decision' })).toHaveLength(1);
      const latest = screen.getAllByRole('listitem').find((item) => item.textContent?.includes('Gate 4'))!;
      expect(within(latest).getByRole('button', { name: 'Undo decision' })).toBeInTheDocument();
    });

    it('offers Undo on the later in the store, as the slice does, when two were recorded at one instant', () => {
      const at = '2026-05-01T00:00:00.000Z';
      // Listed by review date, the later in the store shows first.
      renderUndo([
        review({ id: 'gr-x', rationale: 'Recorded first.', reviewDate: '2026-04-30', before, after, createdAt: at }),
        review({ id: 'gr-y', rationale: 'Recorded second.', reviewDate: '2026-05-01', before, after, createdAt: at }),
      ]);
      const latest = screen.getAllByRole('listitem').find((item) => item.textContent?.includes('Recorded second'))!;
      expect(within(latest).getByRole('button', { name: 'Undo decision' })).toBeInTheDocument();
    });

    it('offers no Undo for a decision recorded before PrismOS kept the project state', () => {
      renderUndo([review({ id: 'legacy' })]);
      expect(screen.queryByRole('button', { name: 'Undo decision' })).not.toBeInTheDocument();
    });

    it('asks first, says where the project goes back to, and undoes only on confirm', async () => {
      const { deleteGateReview, baseElement } = renderUndo([review({ id: 'go-3', before, after })]);

      fireEvent.click(screen.getByRole('button', { name: 'Undo decision' }));
      const dialog = screen.getByRole('alertdialog', { name: 'Undo the Gate 3 Go?' });
      expect(dialog).toHaveTextContent('Deletes this review and returns the project to Development at Gate 3.');
      expect(await axe(baseElement)).toHaveNoViolations();

      fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      expect(deleteGateReview).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: 'Undo decision' }));
      fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Undo decision' }));
      expect(deleteGateReview).toHaveBeenCalledExactlyOnceWith('go-3', expect.any(Function));
    });

    it('says the status goes back when the decision changed it', () => {
      renderUndo([review({ id: 'kill-3', decision: 'kill', before, after: { ...before, status: 'killed' } })]);
      fireEvent.click(screen.getByRole('button', { name: 'Undo decision' }));
      expect(screen.getByRole('alertdialog', { name: 'Undo the Gate 3 Kill?' })).toHaveTextContent(
        'returns the project to Development at Gate 3. Its status goes back to Active.',
      );
    });

    it('is disabled while the project form is being edited', () => {
      renderUndo([review({ before, after })], true);
      expect(screen.getByRole('button', { name: 'Undo decision' })).toBeDisabled();
    });
  });
});
