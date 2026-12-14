import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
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
});
