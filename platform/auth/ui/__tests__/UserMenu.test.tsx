import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------
const { mockPush, mockSignOut, mockUseSession, mockClearSharedData, mockToastSuccess } =
  vi.hoisted(() => ({
    mockPush: vi.fn(),
    mockSignOut: vi.fn(),
    mockUseSession: vi.fn(),
    mockClearSharedData: vi.fn(),
    mockToastSuccess: vi.fn(),
  }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a data-next-link="" href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock('@/platform/auth/auth-client', () => ({
  authClient: {
    signOut: mockSignOut,
    useSession: mockUseSession,
  },
}));

vi.mock('@/platform/storage/client-storage', () => ({
  clearSharedPrismosData: mockClearSharedData,
}));

vi.mock('sonner', () => ({ toast: { success: mockToastSuccess } }));

// Stub lucide icons to avoid SVG rendering complexity
vi.mock('lucide-react', () => ({
  LogOut: () => null,
  Shield: () => null,
}));

import React from 'react';
import { UserMenu } from '../UserMenu';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function renderWithSession(user: { name?: string; email?: string; image?: string } | null) {
  mockUseSession.mockReturnValue(
    user ? { data: { user } } : { data: null },
  );
  return render(<UserMenu />);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
describe('UserMenu', () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockSignOut.mockReset();
    mockClearSharedData.mockReset();
    mockToastSuccess.mockReset();
    mockUseSession.mockReset();
  });

  describe('rendering', () => {
    it('renders nothing when there is no session', () => {
      renderWithSession(null);
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    it('renders the user initial from name when a session exists', () => {
      renderWithSession({ name: 'Alice Director', email: 'alice@example.com' });
      expect(screen.getByRole('button', { name: /account menu/ })).toBeInTheDocument();
      expect(screen.getByText('A')).toBeInTheDocument();
    });

    // D-17 (WCAG 2.5.3): the accessible name holds the name shown on the button.
    it.each([
      [{ name: 'Alice Director', email: 'alice@example.com' }, 'Alice Director'],
      [{ name: '', email: 'bob@example.com' }, 'bob@example.com'],
      [{ email: 'bob@example.com' }, 'bob@example.com'],
    ])('names the button after the user it shows (%o)', (user, shown) => {
      renderWithSession(user);
      const button = screen.getByRole('button', { name: `${shown}, account menu` });
      expect(button).toHaveTextContent(shown);
    });

    // D-18: the circle sits in the sidebar, whose text is white in light (1.10:1 on bg-muted); the
    // initial sets its own color, foreground on muted, about 12:1 in both themes (app/globals.css).
    it('draws the initial in the foreground color on its muted circle', () => {
      renderWithSession({ name: 'Dana Owner', email: 'dana@example.com' });
      expect(screen.getByText('D')).toHaveClass('bg-muted', 'text-foreground');
    });

    it('renders the user initial from email when name is absent', () => {
      renderWithSession({ email: 'bob@example.com' });
      expect(screen.getByText('B')).toBeInTheDocument();
    });

    it('renders ? initial when neither name nor email is present', () => {
      renderWithSession({});
      expect(screen.getByText('?')).toBeInTheDocument();
    });
  });

  // D-24: one name for the page, and a client-side link that keeps the app loaded.
  it('opens the Security page through a Next link', async () => {
    renderWithSession({ name: 'Alice', email: 'alice@example.com' });
    await userEvent.setup().click(screen.getByRole('button', { name: /account menu/ }));

    const item = await screen.findByRole('menuitem', { name: 'Security' });
    expect(item).toHaveAttribute('href', '/auth/mfa-setup');
    expect(item).toHaveAttribute('data-next-link');
  });

  describe('sign-out', () => {
    it('clears shared browser data and redirects to /sign-in', async () => {
      mockSignOut.mockResolvedValue(undefined);
      renderWithSession({ name: 'Alice', email: 'alice@example.com' });

      await userEvent.setup().click(screen.getByRole('button', { name: /account menu/ }));
      await userEvent.setup().click(screen.getByText('Sign Out'));

      await waitFor(() => {
        expect(mockSignOut).toHaveBeenCalledTimes(1);
        expect(mockClearSharedData).toHaveBeenCalledTimes(1);
        expect(mockPush).toHaveBeenCalledWith('/sign-in');
      });
    });

    it('clears data before redirecting (not after)', async () => {
      const callOrder: string[] = [];
      mockSignOut.mockImplementation(async () => { callOrder.push('signOut'); });
      mockClearSharedData.mockImplementation(() => { callOrder.push('clear'); });
      mockPush.mockImplementation(() => { callOrder.push('redirect'); });

      renderWithSession({ name: 'Alice', email: 'alice@example.com' });
      await userEvent.setup().click(screen.getByRole('button', { name: /account menu/ }));
      await userEvent.setup().click(screen.getByText('Sign Out'));

      await waitFor(() => expect(callOrder).toContain('redirect'));
      expect(callOrder).toEqual(['signOut', 'clear', 'redirect']);
    });

    it('shows a success toast after sign-out', async () => {
      mockSignOut.mockResolvedValue(undefined);
      renderWithSession({ name: 'Alice', email: 'alice@example.com' });

      await userEvent.setup().click(screen.getByRole('button', { name: /account menu/ }));
      await userEvent.setup().click(screen.getByText('Sign Out'));

      await waitFor(() => {
        expect(mockToastSuccess).toHaveBeenCalledWith('Signed out');
      });
    });
  });
});
