import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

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
    render(<SignUpForm inviteToken="link-token" />);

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

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith('Sign-up is closed.');
    });
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /create account/i })).not.toBeDisabled();
  });
});
