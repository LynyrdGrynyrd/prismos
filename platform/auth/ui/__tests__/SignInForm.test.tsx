import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------
const { mockPush, mockSearchParamsGet, mockSignInEmail, mockSignInPasskey, mockToastError } =
  vi.hoisted(() => ({
    mockPush: vi.fn(),
    mockSearchParamsGet: vi.fn(),
    mockSignInEmail: vi.fn(),
    mockSignInPasskey: vi.fn(),
    mockToastError: vi.fn(),
  }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => ({ get: mockSearchParamsGet }),
}));

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('@/platform/auth/auth-client', () => ({
  authClient: {
    signIn: {
      email: mockSignInEmail,
      passkey: mockSignInPasskey,
    },
  },
}));

vi.mock('sonner', () => ({ toast: { error: mockToastError } }));

import React from 'react';
import { SignInForm } from '../SignInForm';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function renderForm() {
  return render(<SignInForm />);
}

async function fillAndSubmit(email: string, password: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/email/i), email);
  await user.type(screen.getByLabelText(/password/i), password);
  await user.click(screen.getByRole('button', { name: /^sign in$/i }));
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
describe('SignInForm', () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockSignInEmail.mockReset();
    mockSignInPasskey.mockReset();
    mockToastError.mockReset();
    mockSearchParamsGet.mockReset();
  });

  describe('rendering', () => {
    it('renders email, password fields and sign-in button', () => {
      renderForm();
      expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^sign in$/i })).toBeInTheDocument();
    });

    it('renders passkey button and sign-up link', () => {
      renderForm();
      expect(screen.getByRole('button', { name: /passkey/i })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /sign up/i })).toBeInTheDocument();
    });
  });

  describe('validation', () => {
    it('shows error when submitting empty form', async () => {
      renderForm();
      await userEvent.setup().click(screen.getByRole('button', { name: /^sign in$/i }));
      await waitFor(() => {
        expect(screen.getByText(/invalid email/i)).toBeInTheDocument();
      });
      expect(mockSignInEmail).not.toHaveBeenCalled();
    });

    it('shows error for password shorter than 8 characters', async () => {
      renderForm();
      await fillAndSubmit('user@example.com', 'short');
      await waitFor(() => {
        expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
      });
      expect(mockSignInEmail).not.toHaveBeenCalled();
    });
  });

  describe('successful sign-in redirect', () => {
    it('redirects to the dashboard when no callbackUrl is present', async () => {
      mockSearchParamsGet.mockReturnValue(null);
      mockSignInEmail.mockResolvedValue({});
      renderForm();

      await fillAndSubmit('user@example.com', 'password123');

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/dashboard');
      });
    });

    it('redirects to callbackUrl after successful sign-in', async () => {
      mockSearchParamsGet.mockImplementation((key: string) =>
        key === 'callbackUrl' ? '/portfolio' : null,
      );
      mockSignInEmail.mockResolvedValue({});
      renderForm();

      await fillAndSubmit('user@example.com', 'password123');

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/portfolio');
      });
    });

    it.each([
      [null, '/sign-in/two-factor'],
      ['/projects/p 1', '/sign-in/two-factor?callbackUrl=%2Fprojects%2Fp%201'],
    ])('sends a two-factor account with callbackUrl %s to the code page (X-05)', async (callbackUrl, page) => {
      mockSearchParamsGet.mockImplementation((key: string) => (key === 'callbackUrl' ? callbackUrl : null));
      mockSignInEmail.mockResolvedValue({ data: { twoFactorRedirect: true, twoFactorMethods: ['totp'] }, error: null });
      renderForm();

      await fillAndSubmit('user@example.com', 'password123');

      await waitFor(() => expect(mockPush).toHaveBeenCalledExactlyOnceWith(page));
    });

    it('goes to the dashboard, not another site, when callbackUrl points off-site (X-06)', async () => {
      mockSearchParamsGet.mockImplementation((key: string) => (key === 'callbackUrl' ? '//evil.example' : null));
      mockSignInEmail.mockResolvedValue({});
      renderForm();

      await fillAndSubmit('user@example.com', 'password123');

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/dashboard');
      });
    });

    it('redirects to nested callbackUrl after successful sign-in', async () => {
      mockSearchParamsGet.mockImplementation((key: string) =>
        key === 'callbackUrl' ? '/pipeline/proj-1/financials' : null,
      );
      mockSignInEmail.mockResolvedValue({});
      renderForm();

      await fillAndSubmit('user@example.com', 'password123');

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/pipeline/proj-1/financials');
      });
    });
  });

  describe('failed sign-in', () => {
    // Better Auth's client resolves with { data: null, error } on a 4xx; it does not throw.
    it('shows the returned error and stays on the page', async () => {
      mockSearchParamsGet.mockReturnValue(null);
      mockSignInEmail.mockResolvedValue({
        data: null,
        error: { message: 'Invalid email or password', status: 401, statusText: 'UNAUTHORIZED' },
      });
      renderForm();

      await fillAndSubmit('user@example.com', 'wrongpassword');

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith('Invalid email or password');
      });
      expect(mockPush).not.toHaveBeenCalled();
    });

    it('shows error toast on sign-in failure', async () => {
      mockSearchParamsGet.mockReturnValue(null);
      mockSignInEmail.mockRejectedValue(new Error('Invalid credentials'));
      renderForm();

      await fillAndSubmit('user@example.com', 'wrongpassword');

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith(
          'Sign in failed. Check your credentials.',
        );
      });
      expect(mockPush).not.toHaveBeenCalled();
    });

    it('re-enables submit button after failed sign-in', async () => {
      mockSearchParamsGet.mockReturnValue(null);
      mockSignInEmail.mockRejectedValue(new Error('fail'));
      renderForm();

      await fillAndSubmit('user@example.com', 'password123');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /^sign in$/i })).not.toBeDisabled();
      });
    });
  });

  describe('passkey sign-in', () => {
    it('shows the returned error and stays on the page', async () => {
      mockSearchParamsGet.mockReturnValue(null);
      mockSignInPasskey.mockResolvedValue({
        data: null,
        error: { message: 'Authentication cancelled', status: 400, statusText: 'BAD_REQUEST' },
      });
      renderForm();

      await userEvent.setup().click(screen.getByRole('button', { name: /passkey/i }));

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith('Authentication cancelled');
      });
      expect(mockPush).not.toHaveBeenCalled();
    });

    it('redirects to the dashboard by default after passkey sign-in', async () => {
      mockSearchParamsGet.mockReturnValue(null);
      mockSignInPasskey.mockResolvedValue({});
      renderForm();

      await userEvent.setup().click(screen.getByRole('button', { name: /passkey/i }));

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/dashboard');
      });
    });

    it('redirects to callbackUrl after passkey sign-in', async () => {
      mockSearchParamsGet.mockImplementation((key: string) =>
        key === 'callbackUrl' ? '/dashboard' : null,
      );
      mockSignInPasskey.mockResolvedValue({});
      renderForm();

      await userEvent.setup().click(screen.getByRole('button', { name: /passkey/i }));

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/dashboard');
      });
    });

    it('shows error toast on passkey failure', async () => {
      mockSearchParamsGet.mockReturnValue(null);
      mockSignInPasskey.mockRejectedValue(new Error('passkey fail'));
      renderForm();

      await userEvent.setup().click(screen.getByRole('button', { name: /passkey/i }));

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith('Passkey authentication failed.');
      });
      expect(mockPush).not.toHaveBeenCalled();
    });
  });
});
