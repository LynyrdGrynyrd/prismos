import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import { useIdeaReviewDraft } from '../useIdeaReviewDraft';

const idea: IdeaModel = {
  id: 'idea-review',
  title: 'Review idea',
  description: 'Idea under review',
  submittedBy: 'Bob',
  submittedAt: '2026-04-02T00:00:00.000Z',
  status: 'under-review',
  reviewNotes: 'Promising',
  tags: ['automation'],
  createdAt: '2026-04-02T00:00:00.000Z',
  updatedAt: '2026-04-02T00:00:00.000Z',
};

describe('useIdeaReviewDraft', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('starts from the idea and the reviewer name saved by an earlier review', () => {
    localStorage.setItem('prismos-reviewer-name', 'Dana');

    const { result } = renderHook(() => useIdeaReviewDraft(idea));

    expect(result.current.reviewerName).toBe('Dana');
    expect(result.current.title).toBe('Review idea');
    expect(result.current.reviewNotes).toBe('Promising');
    expect(result.current.tags).toEqual(['automation']);
  });

  it('remembers the reviewer name for the next review', () => {
    const first = renderHook(() => useIdeaReviewDraft(idea));
    act(() => first.result.current.handleReviewerNameChange('Lee'));
    first.unmount();

    const next = renderHook(() => useIdeaReviewDraft({ ...idea, id: 'idea-other' }));

    expect(next.result.current.reviewerName).toBe('Lee');
  });
});
