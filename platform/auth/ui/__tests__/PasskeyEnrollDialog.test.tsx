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

/** The button that opens the dialog, as the MFA setup page passes one. */
const TRIGGER = <button type="button">Open</button>;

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
    render(<PasskeyEnrollDialog open onOpenChange={() => {}} trigger={TRIGGER} />);

    await userEvent.setup().click(screen.getByRole('button', { name: /register new passkey/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith('Registration cancelled');
    });
    expect(mockToastSuccess).not.toHaveBeenCalled();
  });

  it('keeps a passkey the server refuses to delete, and says so', async () => {
    const listed = [{ id: 'pk-1', name: 'Laptop', createdAt: '2026-12-01T00:00:00.000Z' }];
    vi.mocked(fetch).mockImplementation(async (input) =>
      String(input).includes('delete-passkey')
        ? new Response('{"message":"Forbidden"}', { status: 403 })
        : new Response(JSON.stringify(listed), { status: 200 }),
    );
    render(<PasskeyEnrollDialog open onOpenChange={() => {}} trigger={TRIGGER} />);

    await userEvent.setup().click(await screen.findByRole('button', { name: 'Remove passkey Laptop' }));

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith('Failed to remove passkey.'));
    expect(mockToastSuccess).not.toHaveBeenCalled();
    expect(screen.getByText('Laptop')).toBeInTheDocument();
  });

  // D-11: `disabled` while busy dropped focus out of the open dialog.
  it('keeps Register new passkey focused while it runs', async () => {
    let release = () => {};
    mockAddPasskey.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = () => resolve({ data: null, error: { message: 'Registration cancelled' } });
        }),
    );
    const user = userEvent.setup();
    render(<PasskeyEnrollDialog open onOpenChange={() => {}} trigger={TRIGGER} />);
    const button = screen.getByRole('button', { name: /register new passkey/i });

    button.focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(button).toHaveAttribute('aria-disabled', 'true'));
    expect(button).toBeEnabled();
    await user.keyboard('{Enter}');
    release();

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith('Registration cancelled'));
    expect(mockAddPasskey).toHaveBeenCalledTimes(1);
    expect(button).toHaveFocus();
  });
});
