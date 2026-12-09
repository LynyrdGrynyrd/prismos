import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockAddPasskey, mockToastError, mockToastSuccess } = vi.hoisted(() => ({
  mockAddPasskey: vi.fn(),
  mockToastError: vi.fn(),
  mockToastSuccess: vi.fn(),
}));

vi.mock('@/platform/auth/auth-client', () => ({ authClient: { passkey: { addPasskey: mockAddPasskey } } }));

vi.mock('sonner', () => ({ toast: { error: mockToastError, success: mockToastSuccess } }));

import { PasskeyEnrollDialog } from '../PasskeyEnrollDialog';

describe('PasskeyEnrollDialog', () => {
  beforeEach(() => {
    mockAddPasskey.mockReset();
    mockToastError.mockReset();
    mockToastSuccess.mockReset();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('[]', { status: 200 })));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // Better Auth's client resolves with { data: null, error } on a 4xx; it does not throw.
  it('reports a cancelled registration instead of success', async () => {
    mockAddPasskey.mockResolvedValue({
      data: null,
      error: { message: 'Registration cancelled', status: 400, statusText: 'BAD_REQUEST' },
    });
    render(<PasskeyEnrollDialog open onOpenChange={() => {}} />);

    await userEvent.setup().click(screen.getByRole('button', { name: /register new passkey/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith('Registration cancelled');
    });
    expect(mockToastSuccess).not.toHaveBeenCalled();
  });
});
