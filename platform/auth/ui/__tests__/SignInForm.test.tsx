import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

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
  return render(<SignInForm signUpOpen={false} />);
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

    // D-22: the divider's label sits on the card, so it takes the card's color, not the page's.
    it('draws the Or label on the card color', () => {
      renderForm();
      expect(screen.getByText('Or')).toHaveClass('bg-card');
      expect(screen.getByText('Or')).not.toHaveClass('bg-background');
    });

    it('renders the passkey button', () => {
      renderForm();
      expect(screen.getByRole('button', { name: /passkey/i })).toBeInTheDocument();
    });

    // D-16: once an account exists, sign-up takes an invite link, so the page does not offer it.
    it('links to sign-up only while the owner can still sign up', () => {
      const { unmount } = renderForm();
      expect(screen.queryByRole('link', { name: /sign up/i })).toBeNull();
      unmount();
      render(<SignInForm signUpOpen />);
      expect(screen.getByRole('link', { name: /sign up/i })).toHaveAttribute('href', '/sign-up');
    });
  });

  describe('validation', () => {
    // D-08: each message is tied to its field, so a screen reader reads it with the field.
    it('marks each empty field invalid and describes it by its message', async () => {
      const { container } = render(<main><SignInForm signUpOpen={false} /></main>);
      await userEvent.setup().click(screen.getByRole('button', { name: /^sign in$/i }));

      const email = await screen.findByLabelText('Email');
      await waitFor(() => expect(email).toHaveAttribute('aria-invalid', 'true'));
      expect(email).toHaveAccessibleDescription('Email is required');
      const password = screen.getByLabelText('Password');
      expect(password).toHaveAttribute('aria-invalid', 'true');
      expect(password).toHaveAccessibleDescription('Password is required');
      expect(mockSignInEmail).not.toHaveBeenCalled();
      expect(await axe(container)).toHaveNoViolations();
    });

    // D-08: the server judges the password; sign-in has no length rule of its own.
    it('sends a short password to the server', async () => {
      mockSearchParamsGet.mockReturnValue(null);
      mockSignInEmail.mockResolvedValue({});
      renderForm();
      await fillAndSubmit('user@example.com', 'short');
      await waitFor(() => expect(mockSignInEmail).toHaveBeenCalledWith({ email: 'user@example.com', password: 'short' }));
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

      // D-08: on the form, announced, not in a toast that goes away.
      expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
      expect(mockToastError).not.toHaveBeenCalled();
      expect(mockPush).not.toHaveBeenCalled();
    });

    it('shows a thrown sign-in failure on the form', async () => {
      mockSearchParamsGet.mockReturnValue(null);
      mockSignInEmail.mockRejectedValue(new Error('Invalid credentials'));
      renderForm();

      await fillAndSubmit('user@example.com', 'wrongpassword');

      expect(await screen.findByRole('alert')).toHaveTextContent('Sign in failed. Check your credentials.');
      expect(mockPush).not.toHaveBeenCalled();
    });

    // D-11: `disabled` while busy dropped keyboard focus to <body>.
    it('keeps Sign In focused while it signs in, and ignores a second press', async () => {
      let release = () => {};
      mockSignInEmail.mockImplementation(
        () =>
          new Promise((resolve) => {
            release = () => resolve({ data: null, error: { message: 'Invalid email or password' } });
          }),
      );
      const user = userEvent.setup();
      renderForm();
      await user.type(screen.getByLabelText(/email/i), 'user@example.com');
      await user.type(screen.getByLabelText(/password/i), 'wrongpassword');
      const button = screen.getByRole('button', { name: /^sign in$/i });

      button.focus();
      await user.keyboard('{Enter}');
      await waitFor(() => expect(button).toHaveAttribute('aria-disabled', 'true'));
      expect(button).toBeEnabled();
      await user.keyboard('{Enter}');
      release();

      expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
      expect(mockSignInEmail).toHaveBeenCalledTimes(1);
      expect(button).toHaveFocus();
      expect(button).toHaveAttribute('aria-disabled', 'false');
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

      expect(await screen.findByRole('alert')).toHaveTextContent('Authentication cancelled');
      expect(mockPush).not.toHaveBeenCalled();
    });

    // D-28: "Auth cancelled" did not say that this device may have no passkey for the site.
    it.each(['ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY', 'AUTH_CANCELLED'])('says how to go on when the browser ceremony fails (%s)', async (code) => {
      mockSearchParamsGet.mockReturnValue(null);
      mockSignInPasskey.mockResolvedValue({
        data: null,
        error: { code, message: 'Auth cancelled', status: 400, statusText: 'BAD_REQUEST' },
      });
      renderForm();

      await userEvent.setup().click(screen.getByRole('button', { name: /passkey/i }));

      expect(await screen.findByRole('alert')).toHaveTextContent('No passkey was used. Sign in with your password, or try again.');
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

    it('shows a thrown passkey failure on the form', async () => {
      mockSearchParamsGet.mockReturnValue(null);
      mockSignInPasskey.mockRejectedValue(new Error('passkey fail'));
      renderForm();

      await userEvent.setup().click(screen.getByRole('button', { name: /passkey/i }));

      expect(await screen.findByRole('alert')).toHaveTextContent('Passkey authentication failed.');
      expect(mockPush).not.toHaveBeenCalled();
    });
  });
});
