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

vi.mock('@/lib/auth-client', () => ({
  authClient: {
    signOut: mockSignOut,
    useSession: mockUseSession,
  },
}));

vi.mock('@/lib/client-storage', () => ({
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
    vi.unstubAllEnvs();
  });

  describe('rendering', () => {
    it('renders nothing when there is no session', () => {
      renderWithSession(null);
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    it('renders the user initial from name when a session exists', () => {
      renderWithSession({ name: 'Alice Director', email: 'alice@example.com' });
      expect(screen.getByLabelText('User menu')).toBeInTheDocument();
      expect(screen.getByText('A')).toBeInTheDocument();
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

  describe('sign-out in localStorage mode (auth disabled)', () => {
    it('calls signOut and redirects to /sign-in', async () => {
      mockSignOut.mockResolvedValue(undefined);
      // NEXT_PUBLIC_AUTH_ENABLED is not set
      renderWithSession({ name: 'Alice', email: 'alice@example.com' });

      await userEvent.setup().click(screen.getByLabelText('User menu'));
      await userEvent.setup().click(screen.getByText('Sign Out'));

      await waitFor(() => {
        expect(mockSignOut).toHaveBeenCalledTimes(1);
        expect(mockPush).toHaveBeenCalledWith('/sign-in');
      });
    });

    it('does NOT clear shared data when auth is disabled', async () => {
      mockSignOut.mockResolvedValue(undefined);
      renderWithSession({ name: 'Alice', email: 'alice@example.com' });

      await userEvent.setup().click(screen.getByLabelText('User menu'));
      await userEvent.setup().click(screen.getByText('Sign Out'));

      await waitFor(() => expect(mockPush).toHaveBeenCalled());
      expect(mockClearSharedData).not.toHaveBeenCalled();
    });
  });

  describe('sign-out in DB mode (auth enabled)', () => {
    it('clears shared browser data and redirects to /sign-in', async () => {
      vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
      mockSignOut.mockResolvedValue(undefined);
      renderWithSession({ name: 'Alice', email: 'alice@example.com' });

      await userEvent.setup().click(screen.getByLabelText('User menu'));
      await userEvent.setup().click(screen.getByText('Sign Out'));

      await waitFor(() => {
        expect(mockSignOut).toHaveBeenCalledTimes(1);
        expect(mockClearSharedData).toHaveBeenCalledTimes(1);
        expect(mockPush).toHaveBeenCalledWith('/sign-in');
      });
    });

    it('clears data before redirecting (not after)', async () => {
      vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
      const callOrder: string[] = [];
      mockSignOut.mockImplementation(async () => { callOrder.push('signOut'); });
      mockClearSharedData.mockImplementation(() => { callOrder.push('clear'); });
      mockPush.mockImplementation(() => { callOrder.push('redirect'); });

      renderWithSession({ name: 'Alice', email: 'alice@example.com' });
      await userEvent.setup().click(screen.getByLabelText('User menu'));
      await userEvent.setup().click(screen.getByText('Sign Out'));

      await waitFor(() => expect(callOrder).toContain('redirect'));
      expect(callOrder).toEqual(['signOut', 'clear', 'redirect']);
    });

    it('shows a success toast after sign-out', async () => {
      vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
      mockSignOut.mockResolvedValue(undefined);
      renderWithSession({ name: 'Alice', email: 'alice@example.com' });

      await userEvent.setup().click(screen.getByLabelText('User menu'));
      await userEvent.setup().click(screen.getByText('Sign Out'));

      await waitFor(() => {
        expect(mockToastSuccess).toHaveBeenCalledWith('Signed out');
      });
    });
  });
});
