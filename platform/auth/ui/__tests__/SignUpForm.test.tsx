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

  it('redirects home after sign-up', async () => {
    mockSignUpEmail.mockResolvedValue({ data: { user: {} }, error: null });
    render(<SignUpForm />);

    await fillAndSubmit();

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/');
    });
    expect(mockToastError).not.toHaveBeenCalled();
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
