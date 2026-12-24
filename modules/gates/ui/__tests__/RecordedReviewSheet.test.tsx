import { render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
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

  it('prints a threshold as Yes or No, and as the score it was given in a review recorded before', () => {
    const shouldMeet = [{ criterion: 'PRISM score ≥ 65', met: true }, { criterion: 'MRL ≥ 4', met: false }, { criterion: 'Payback ≤ 3 years', score: 5 }];
    render(<RecordedReviewSheet project={makeProject()} review={{ ...REVIEW, shouldMeet }} />);
    const lines = within(screen.getByRole('list', { name: 'Should meet' })).getAllByRole('listitem').map((li) => li.textContent);
    expect(lines).toEqual(['PRISM score ≥ 65Yes', 'MRL ≥ 4No', 'Payback ≤ 3 years5 of 10']);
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
