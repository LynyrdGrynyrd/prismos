import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SubmitIdeaModal } from '../SubmitIdeaModal';

describe('SubmitIdeaModal', () => {
  // tailwind-merge 3 reads an arbitrary font-[...] value as a weight, so a literal
  // font-family class silently dropped the title's font-semibold.
  it('keeps the dialog title semibold next to the display font', () => {
    render(<SubmitIdeaModal open onOpenChange={vi.fn()} />);
    const title = screen.getByRole('heading', { name: 'Submit an Idea' });
    expect(title).toHaveClass('font-semibold', 'font-display');
  });
});
