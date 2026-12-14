import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import { PrismIdeaCard } from '../PrismIdeaCard';

const STAMP = '2026-12-01T12:00:00.000Z';
const IDEA: IdeaModel = {
  id: 'idea-1',
  title: 'Bio-based plasticizer',
  description: 'Replace phthalates in flexible PVC.',
  submittedBy: 'Alice',
  submittedAt: STAMP,
  status: 'submitted',
  createdAt: STAMP,
  updatedAt: STAMP,
};

function renderCard(idea: IdeaModel) {
  return render(<PrismIdeaCard idea={idea} onStartReview={vi.fn()} onOpenReview={vi.fn()} onReopen={vi.fn()} />);
}

describe('PrismIdeaCard', () => {
  it('shows a declined idea’s reason, notes and reviewer (C-09)', async () => {
    const { container } = renderCard({
      ...IDEA,
      status: 'declined',
      declineReason: 'Not a fit',
      reviewNotes: 'Too costly',
      reviewedBy: 'Dana',
      reviewedAt: '2026-12-02T12:00:00.000Z',
    });

    expect(screen.getByText('Decline reason:').parentElement).toHaveTextContent('Decline reason: Not a fit');
    expect(screen.getByText('Review notes:').parentElement).toHaveTextContent('Review notes: Too costly');
    expect(screen.getByText('Reviewed by Dana · Dec 2, 2026')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('shows a promoted idea’s notes and reviewer, and no decline reason (C-09)', () => {
    renderCard({ ...IDEA, status: 'promoted', declineReason: 'Old reason', reviewNotes: 'Strong fit', reviewedAt: '2026-12-02T12:00:00.000Z' });

    expect(screen.getByText('Review notes:').parentElement).toHaveTextContent('Review notes: Strong fit');
    expect(screen.getByText('Reviewed Dec 2, 2026')).toBeInTheDocument();
    expect(screen.queryByText('Decline reason:')).not.toBeInTheDocument();
  });

  it('shows no review record before a decision', () => {
    renderCard({ ...IDEA, status: 'under-review', reviewNotes: 'Draft', reviewedBy: 'Dana', reviewedAt: STAMP });

    expect(screen.queryByText('Review notes:')).not.toBeInTheDocument();
    expect(screen.queryByText(/^Reviewed/)).not.toBeInTheDocument();
  });
});

describe('PrismIdeaCard long words (C-08)', () => {
  it('wraps a long title or tag inside the card and keeps the badge whole', () => {
    const word = 'Polyamide'.repeat(12);
    const { container } = renderCard({ ...IDEA, title: `Test ${word}`, tags: [word] });

    // jsdom has no layout: the card sets the wrapping that every line inside it inherits.
    const card = container.firstElementChild;
    expect(card).toHaveClass('min-w-0', '[overflow-wrap:anywhere]');
    expect(screen.getByRole('heading', { level: 2 })).toHaveClass('min-w-0');
    expect(screen.getByText('Submitted').closest('.shrink-0')).not.toBeNull();
  });
});
