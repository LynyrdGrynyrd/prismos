import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { SubmitIdeaModal } from '../SubmitIdeaModal';

describe('SubmitIdeaModal', () => {
  // tailwind-merge 3 reads an arbitrary font-[...] value as a weight, so a literal
  // font-family class silently dropped the title's font-semibold.
  it('keeps the dialog title semibold next to the display font', () => {
    render(<SubmitIdeaModal open onOpenChange={vi.fn()} />);
    const title = screen.getByRole('heading', { name: 'Submit an Idea' });
    expect(title).toHaveClass('font-semibold', 'font-display');
  });

  it('ties each error to its field and focuses the first invalid one (C-06)', async () => {
    const user = userEvent.setup();
    render(<SubmitIdeaModal open onOpenChange={vi.fn()} />);
    const title = screen.getByRole('textbox', { name: /^Title/ });
    const description = screen.getByRole('textbox', { name: /^Description/ });
    const submittedBy = screen.getByRole('textbox', { name: /^Submitted By/ });
    for (const field of [title, description, submittedBy]) expect(field).toBeRequired();

    await user.type(title, 'Recycled filler');
    await user.click(screen.getByRole('button', { name: 'Submit Idea' }));

    expect(description).toHaveFocus();
    expect(title).not.toHaveAttribute('aria-invalid');
    expect(description).toHaveAttribute('aria-invalid', 'true');
    expect(description).toHaveAccessibleDescription('Description is required.');
    expect(submittedBy).toHaveAccessibleDescription('Submitted By is required.');
    expect(await axe(screen.getByRole('dialog'))).toHaveNoViolations();
  });

  // Owner, 2026-12-15: scores are chosen with the 0-10 buttons Review Idea uses (C-10), not typed.
  describe('initial score', () => {
    beforeEach(() => useStore.setState({ prismIdeas: [] }));

    async function submit(user: ReturnType<typeof userEvent.setup>) {
      await user.type(screen.getByRole('textbox', { name: /^Title/ }), 'Recycled filler');
      await user.type(screen.getByRole('textbox', { name: /^Description/ }), 'Use regrind as filler');
      await user.type(screen.getByRole('textbox', { name: /^Submitted By/ }), 'Ana');
      await user.click(screen.getByRole('button', { name: 'Submit Idea' }));
    }

    it('is chosen with the 0-10 buttons', async () => {
      const user = userEvent.setup();
      render(<SubmitIdeaModal open onOpenChange={vi.fn()} />);
      const scores = screen.getByRole('toolbar', { name: /Initial Score/ });
      expect(screen.queryByRole('spinbutton', { name: /Initial Score/ })).toBeNull();

      await user.click(within(scores).getByRole('button', { name: 'Score 7 of 10' }));
      await submit(user);

      expect(useStore.getState().prismIdeas[0]?.score).toBe(7);
    });

    it('is cleared by pressing it again, and an idea can go without one', async () => {
      const user = userEvent.setup();
      render(<SubmitIdeaModal open onOpenChange={vi.fn()} />);
      const seven = within(screen.getByRole('toolbar', { name: /Initial Score/ })).getByRole('button', { name: 'Score 7 of 10' });

      await user.click(seven);
      await user.click(seven);
      expect(seven).toHaveAttribute('aria-pressed', 'false');
      await submit(user);

      expect(useStore.getState().prismIdeas[0]).not.toHaveProperty('score');
    });
  });
});
