import { render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { gateSnapshot } from '@/modules/gates/model/decision-outcome';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import { RecordedReviewSheet } from '../RecordedReviewSheet';

const REVIEW: GateReviewRecord = {
  id: 'r1', projectId: 'proj-1', gateNumber: 3, reviewDate: '2026-11-20', attendees: [], deliverables: [],
  decision: 'go', rationale: 'The pilot batch met the spec.', nextGateDate: '2027-04-01',
  mustMeet: [{ criterion: 'Pilot batch in spec', met: true }], shouldMeet: [],
  createdAt: '2026-11-20T00:00:00Z', updatedAt: '2026-11-20T00:00:00Z',
};

const line = (term: string) => screen.queryByText(term, { selector: 'dt' })?.nextElementSibling?.textContent;

describe('RecordedReviewSheet', () => {
  it('prints the decision, its criteria and its rationale for the gate it was made at', async () => {
    const { container } = render(<RecordedReviewSheet project={makeProject({ stage: 'testing', gateNumber: 4 })} review={REVIEW} />);
    expect(screen.getByText('Gate 3 Decision · Nov 20, 2026')).toBeInTheDocument();
    expect(line('Rationale')).toBe('The pilot batch met the spec.');
    expect(line('Next gate date')).toBe('Apr 1, 2027');
    expect(screen.getByText('Pilot batch in spec')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('prints why a project was killed, as the meeting decided it', () => {
    const after = { stage: 'development', gateNumber: 3, status: 'killed', killReason: 'spun-out' } as const;
    render(<RecordedReviewSheet project={makeProject({ status: 'killed', killReason: 'licensed-out' })} review={{ ...REVIEW, decision: 'kill', after }} />);
    expect(screen.getByText('Kill: spun out')).toBeInTheDocument();
  });

  it('prints a threshold as Yes or No, and as the score it was given in a review recorded before', () => {
    const shouldMeet = [{ criterion: 'PRISM score ≥ 65', met: true }, { criterion: 'MRL ≥ 4', met: false }, { criterion: 'Payback ≤ 3 years', score: 5 }];
    render(<RecordedReviewSheet project={makeProject()} review={{ ...REVIEW, shouldMeet }} />);
    const lines = within(screen.getByRole('list', { name: 'Should meet' })).getAllByRole('listitem').map((li) => li.textContent);
    expect(lines).toEqual(['PRISM score ≥ 65Yes', 'MRL ≥ 4No', 'Payback ≤ 3 years5 of 10']);
  });

  it('says which criteria were left open, and when each attendee signed and under whose account', () => {
    const attendees = [
      { id: 'a', name: 'Ana', role: 'Sponsor', signedOff: true, signedAt: '2026-12-02T15:00:00.000Z', signedBy: 'Dana Cho' },
      { id: 'b', name: 'Ben', role: 'R&D', signedOff: true },
      { id: 'c', name: 'Cy', role: 'Finance', signedOff: false },
    ];
    const criteria = { mustMeet: [{ criterion: 'Pilot batch in spec', unanswered: true as const }], shouldMeet: [{ criterion: 'Resource plan realistic', unanswered: true as const }] };
    render(<RecordedReviewSheet project={makeProject()} review={{ ...REVIEW, ...criteria, decision: 'hold', attendees }} />);
    for (const [list, line] of [['Must meet', 'Pilot batch in specNot answered'], ['Should meet', 'Resource plan realisticNot answered']] as const) {
      expect(screen.getByRole('list', { name: list })).toHaveTextContent(line);
    }
    const cells = screen.getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell').slice(2).map((cell) => cell.textContent));
    expect(cells).toEqual([['Signed off, recorded by Dana Cho', 'Dec 2, 2026'], ['Signed off', ''], ['', '']]);
  });

  it('prints what was known of the assumptions, naming the ones that did not hold up', () => {
    const snapshot = (assumptions?: { text: string; held?: boolean }[]) => ({ ...gateSnapshot(makeProject(), '2026-11-20T00:00:00Z'), ...(assumptions && { assumptions }) });
    const { unmount } = render(<RecordedReviewSheet project={makeProject()} review={{ ...REVIEW, snapshot: snapshot() }} />);
    expect(line('Assumptions')).toBeUndefined();
    unmount();
    const known = [{ text: 'A', held: true }, { text: 'B', held: true }, { text: 'Converters pay the premium', held: false }, { text: 'No new air permit' }, { text: 'Two shifts are enough' }];
    render(<RecordedReviewSheet project={makeProject()} review={{ ...REVIEW, snapshot: snapshot(known) }} />);
    expect(line('Assumptions')).toBe('2 held up. 1 proved wrong: Converters pay the premium. 2 untested: No new air permit; Two shifts are enough');
  });

  it('names who decided and, in team mode, the member who recorded it', () => {
    const { unmount } = render(<RecordedReviewSheet project={makeProject()} review={REVIEW} />);
    expect(line('Recorded by')).toBeUndefined();
    unmount();
    render(<RecordedReviewSheet project={makeProject()} review={{ ...REVIEW, decidedBy: 'Portfolio Review Board', recordedBy: 'Dana Cho' }} />);
    expect(line('Decided by')).toBe('Portfolio Review Board');
    expect(line('Recorded by')).toBe('Dana Cho');
  });
});
