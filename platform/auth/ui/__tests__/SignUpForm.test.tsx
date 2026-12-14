import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

const { mockPush, mockSignUpEmail, mockToastError } = vi.hoisted(() => ({
  mockPush: vi.fn(),
  mockSignUpEmail: vi.fn(),
  mockToastError: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => ({ get: () => null }),
}));

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('@/platform/auth/auth-client', () => ({ authClient: { signUp: { email: mockSignUpEmail } } }));

vi.mock('sonner', () => ({ toast: { error: mockToastError } }));

import React from 'react';
import { SignUpForm } from '../SignUpForm';

async function fillAndSubmit() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/name/i), 'Second');
  await user.type(screen.getByLabelText(/email/i), 'second@example.com');
  await user.type(screen.getByLabelText(/password/i), 'password123');
  await user.click(screen.getByRole('button', { name: /create account/i }));
}

describe('SignUpForm', () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockSignUpEmail.mockReset();
    mockToastError.mockReset();
  });

  it('lands on the dashboard after sign-up (X-05)', async () => {
    mockSignUpEmail.mockResolvedValue({ data: { user: {} }, error: null });
    render(<SignUpForm />);

    await fillAndSubmit();

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/dashboard');
    });
    expect(mockToastError).not.toHaveBeenCalled();
  });

  // X-05: the token comes only from the invite link, and travels in a header the server hook reads.
  it('has no invite token field', () => {
    render(<SignUpForm />);
    expect(screen.queryByLabelText(/invite|token/i)).not.toBeInTheDocument();
  });

  it("sends the invite link's token in a header, not in the account", async () => {
    mockSignUpEmail.mockResolvedValue({ data: { user: {} }, error: null });
    render(<SignUpForm invite={{ token: 'link-token', role: 'evaluator' }} />);

    await fillAndSubmit();

    await waitFor(() => expect(mockSignUpEmail).toHaveBeenCalledTimes(1));
    expect(mockSignUpEmail).toHaveBeenCalledWith(
      { name: 'Second', email: 'second@example.com', password: 'password123' },
      { headers: { 'x-prismos-invite': 'link-token' } },
    );
  });

  // Better Auth's client resolves with { data: null, error } on a 4xx; it does not throw.
  it('shows a refused sign-up and stays on the page', async () => {
    mockSignUpEmail.mockResolvedValue({
      data: null,
      error: { message: 'Sign-up is closed.', status: 403, statusText: 'FORBIDDEN' },
    });
    render(<SignUpForm />);

    await fillAndSubmit();

    // D-08: on the form, announced, not in a toast that goes away.
    expect(await screen.findByRole('alert')).toHaveTextContent('Sign-up is closed.');
    expect(mockToastError).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /create account/i })).not.toBeDisabled();
  });

  // D-25: an invitee learns the role the link grants before signing up.
  it.each([
    [undefined, 'Create an account'],
    [{ token: 'link-token', role: 'evaluator' as const }, 'Join as Evaluator'],
    [{ token: 'link-token', role: 'director' as const }, 'Join as Director'],
  ])('titles the card for invite %o as %s', (invite, title) => {
    render(<SignUpForm {...(invite ? { invite } : {})} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(title);
  });

  // D-08: each message is tied to its field, so a screen reader reads it with the field.
  it('marks each empty field invalid and describes it by its message', async () => {
    const { container } = render(<main><SignUpForm /></main>);
    await userEvent.setup().click(screen.getByRole('button', { name: /create account/i }));

    const name = screen.getByLabelText('Name');
    await waitFor(() => expect(name).toHaveAttribute('aria-invalid', 'true'));
    expect(name).toHaveAccessibleDescription('Name is required');
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Email is required');
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Password must be at least 8 characters');
    expect(mockSignUpEmail).not.toHaveBeenCalled();
    expect(await axe(container)).toHaveNoViolations();
  });

  // D-11: `disabled` while busy dropped keyboard focus to <body>.
  it('keeps Create Account focused while it runs, and ignores a second press', async () => {
    let release = () => {};
    mockSignUpEmail.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = () => resolve({ data: null, error: { message: 'Sign-up is closed.' } });
        }),
    );
    const user = userEvent.setup();
    render(<SignUpForm />);
    await user.type(screen.getByLabelText(/name/i), 'Second');
    await user.type(screen.getByLabelText(/email/i), 'second@example.com');
    await user.type(screen.getByLabelText(/password/i), 'password123');
    const button = screen.getByRole('button', { name: /create account/i });

    button.focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(button).toHaveAttribute('aria-disabled', 'true'));
    expect(button).toBeEnabled();
    await user.keyboard('{Enter}');
    release();

    expect(await screen.findByRole('alert')).toHaveTextContent('Sign-up is closed.');
    expect(mockSignUpEmail).toHaveBeenCalledTimes(1);
    expect(button).toHaveFocus();
  });
});
