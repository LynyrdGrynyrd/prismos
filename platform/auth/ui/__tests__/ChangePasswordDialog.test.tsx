import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

const { changePassword, toast } = vi.hoisted(() => ({ changePassword: vi.fn(), toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/platform/auth/auth-client', () => ({ authClient: { changePassword } }));
vi.mock('sonner', () => ({ toast }));

import { ChangePasswordDialog } from '../ChangePasswordDialog';

const OLD = 'correct-horse-battery-9';
const NEW = 'a-new-horse-battery-10';

async function openDialog() {
  const user = userEvent.setup();
  render(<ChangePasswordDialog trigger={<button type="button">Open</button>} />);
  await user.click(screen.getByRole('button', { name: 'Open' }));
  const dialog = await screen.findByRole('dialog', { name: 'Change password' });
  return { user, dialog, current: within(dialog).getByLabelText('Current password'), next: within(dialog).getByLabelText('New password') };
}

describe('ChangePasswordDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    changePassword.mockResolvedValue({ data: { token: 't' }, error: null });
  });

  it('changes the password and ends the other sessions', async () => {
    const { user, dialog, current, next } = await openDialog();
    expect(current).toHaveAttribute('autocomplete', 'current-password');
    expect(next).toHaveAttribute('autocomplete', 'new-password');
    expect(await axe(dialog)).toHaveNoViolations();

    await user.type(current, OLD);
    await user.type(next, `${NEW}{Enter}`);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(changePassword).toHaveBeenCalledWith({ currentPassword: OLD, newPassword: NEW, revokeOtherSessions: true });
    expect(toast.success).toHaveBeenCalledWith('Password changed, and signed out everywhere else');
  });

  it('says what is missing at its field, and sends nothing', async () => {
    const { user, current, next } = await openDialog();
    await user.type(next, 'elevenchars{Enter}');
    await waitFor(() => expect(current).toHaveAccessibleDescription('Password is required'));
    expect(next).toHaveAccessibleDescription('Password must be at least 12 characters');
    expect(changePassword).not.toHaveBeenCalled();
  });

  it.each([
    ['refused', () => Promise.resolve({ data: null, error: { message: 'Invalid password' } }), 'Invalid password'],
    ['not answered', () => Promise.reject(new TypeError('Failed to fetch')), 'Could not change the password.'],
  ])('stays open and says so when it is %s', async (_what, answer, text) => {
    changePassword.mockImplementation(answer);
    const { user, dialog, current, next } = await openDialog();
    await user.type(current, 'wrong');
    await user.type(next, `${NEW}{Enter}`);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(text);
    expect(next).toHaveValue(NEW);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('forgets what was typed once it is closed', async () => {
    const { user, dialog, current } = await openDialog();
    await user.type(current, OLD);
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.click(screen.getByRole('button', { name: 'Open' }));
    expect(await screen.findByLabelText('Current password')).toHaveValue('');
  });
});
