import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockEnable, mockVerifyTotp, mockToastError, mockToastSuccess } = vi.hoisted(() => ({
  mockEnable: vi.fn(),
  mockVerifyTotp: vi.fn(),
  mockToastError: vi.fn(),
  mockToastSuccess: vi.fn(),
}));

vi.mock('@/platform/auth/auth-client', () => ({
  authClient: { twoFactor: { enable: mockEnable, verifyTotp: mockVerifyTotp } },
}));

vi.mock('sonner', () => ({ toast: { error: mockToastError, success: mockToastSuccess } }));

import { MfaSetupDialog } from '../MfaSetupDialog';

/** The button that opens the dialog, as the MFA setup page passes one. */
const TRIGGER = <button type="button">Open</button>;

describe('MfaSetupDialog', () => {
  beforeEach(() => {
    mockEnable.mockReset();
    mockVerifyTotp.mockReset();
    mockToastError.mockReset();
    mockToastSuccess.mockReset();
    mockEnable.mockResolvedValue({
      data: { method: 'totp', totpURI: 'otpauth://totp/PrismOS?secret=JBSWY3DPEHPK3PXP' },
      error: null,
    });
  });

  // Better Auth's client resolves with { data: null, error } on a 4xx; it does not throw.
  it('keeps two-factor off when the code is refused', async () => {
    mockVerifyTotp.mockResolvedValue({
      data: null,
      error: { message: 'Invalid code', status: 401, statusText: 'UNAUTHORIZED' },
    });
    const user = userEvent.setup();
    render(<MfaSetupDialog open onOpenChange={() => {}} trigger={TRIGGER} />);

    await user.type(screen.getByLabelText('Current password'), 'correct-horse-battery-9');
    await user.click(screen.getByRole('button', { name: /generate secret/i }));
    await user.type(await screen.findByLabelText(/verification code/i), '123456');
    await user.click(screen.getByRole('button', { name: /verify & enable/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith('Invalid code. Try again.');
    });
    expect(mockToastSuccess).not.toHaveBeenCalled();
    expect(screen.queryByText(/save your backup codes/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/verification code/i)).toBeInTheDocument();
  });

  // X-05: Better Auth enables two-factor only with the account's password; '' always failed.
  it('sends the password the user typed', async () => {
    const user = userEvent.setup();
    render(<MfaSetupDialog open onOpenChange={() => {}} trigger={TRIGGER} />);

    expect(screen.getByRole('button', { name: /generate secret/i })).toBeDisabled();
    await user.type(screen.getByLabelText('Current password'), 'correct-horse-battery-9');
    await user.click(screen.getByRole('button', { name: /generate secret/i }));

    await waitFor(() => expect(mockEnable).toHaveBeenCalledWith({ password: 'correct-horse-battery-9' }));
  });

  // X-05: Better Auth returns the backup codes when two-factor is enabled; verifying returns none.
  it('shows the backup codes from enabling once the code is verified', async () => {
    mockEnable.mockResolvedValue({
      data: { method: 'totp', totpURI: 'otpauth://totp/PrismOS?secret=JBSWY3DPEHPK3PXP', backupCodes: ['abcde-12345', 'fghij-67890'] },
      error: null,
    });
    mockVerifyTotp.mockResolvedValue({ data: { token: 'session-token', user: {} }, error: null });
    const user = userEvent.setup();
    render(<MfaSetupDialog open onOpenChange={() => {}} trigger={TRIGGER} />);

    await user.type(screen.getByLabelText('Current password'), 'correct-horse-battery-9');
    await user.click(screen.getByRole('button', { name: /generate secret/i }));
    await user.type(await screen.findByLabelText(/verification code/i), '123456');
    await user.click(screen.getByRole('button', { name: /verify & enable/i }));

    expect(await screen.findByText('abcde-12345')).toBeInTheDocument();
    expect(screen.getByText('fghij-67890')).toBeInTheDocument();
  });

  // D-11: `disabled` while busy dropped focus out of the open dialog.
  it('keeps Generate Secret focused while it runs and after a wrong password', async () => {
    let release = () => {};
    mockEnable.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = () => resolve({ data: null, error: { message: 'Invalid password' } });
        }),
    );
    const user = userEvent.setup();
    render(<MfaSetupDialog open onOpenChange={() => {}} trigger={TRIGGER} />);
    await user.type(screen.getByLabelText('Current password'), 'wrong-password');
    const button = screen.getByRole('button', { name: /generate secret/i });

    button.focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(button).toHaveAttribute('aria-disabled', 'true'));
    expect(button).toBeEnabled();
    await user.keyboard('{Enter}');
    release();

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith('Invalid password'));
    expect(mockEnable).toHaveBeenCalledTimes(1);
    expect(button).toHaveFocus();
  });

  // D-23: a self-hosted install has no support desk.
  it('names a real next step when no backup codes came back', async () => {
    mockEnable.mockResolvedValue({
      data: { method: 'totp', totpURI: 'otpauth://totp/PrismOS?secret=JBSWY3DPEHPK3PXP', backupCodes: [] },
      error: null,
    });
    mockVerifyTotp.mockResolvedValue({ data: { token: 'session-token', user: {} }, error: null });
    const user = userEvent.setup();
    render(<MfaSetupDialog open onOpenChange={() => {}} trigger={TRIGGER} />);

    await user.type(screen.getByLabelText('Current password'), 'correct-horse-battery-9');
    await user.click(screen.getByRole('button', { name: /generate secret/i }));
    await user.type(await screen.findByLabelText(/verification code/i), '123456');
    await user.click(screen.getByRole('button', { name: /verify & enable/i }));

    expect(await screen.findByText(/no backup codes were returned/i)).toHaveTextContent('Ask a director for help.');
    expect(screen.queryByText(/support/i)).toBeNull();
  });

  // D-15: Enter submits each step, the code field is a one-time code, and Back keeps the secret.
  it('submits each step with Enter and keeps the first secret after Back', async () => {
    mockVerifyTotp.mockResolvedValue({ data: null, error: { message: 'Invalid code' } });
    const user = userEvent.setup();
    render(<MfaSetupDialog open onOpenChange={() => {}} trigger={TRIGGER} />);

    await user.type(screen.getByLabelText('Current password'), 'correct-horse-battery-9{Enter}');
    expect(await screen.findByRole('heading', { name: 'Scan or Add the Key' })).toBeInTheDocument();
    // D-15: a QR code of the otpauth:// URI, with the secret beside it to type in.
    const qr = screen.getByRole('img', { name: 'QR code for your authenticator app' });
    expect(qr.querySelector('path')?.getAttribute('d')).toMatch(/^M\d+ \d+h1v1h-1z/);
    const secret = screen.getByText('JBSW').parentElement;
    expect(secret).toHaveTextContent(/^JBSWY3DPEHPK3PXP$/);
    expect(secret?.querySelectorAll('span')).toHaveLength(4);
    const code = screen.getByLabelText(/verification code/i);
    expect(code).toHaveAttribute('autocomplete', 'one-time-code');
    expect(code).toHaveAttribute('inputmode', 'numeric');

    await user.type(code, '123456{Enter}');
    await waitFor(() => expect(mockVerifyTotp).toHaveBeenCalledWith({ code: '123456' }));

    await user.click(screen.getByRole('button', { name: 'Back' }));
    await user.click(screen.getByRole('button', { name: /generate secret/i }));
    expect(await screen.findByText('JBSW')).toBeInTheDocument();
    expect(mockEnable).toHaveBeenCalledTimes(1);
  });

  // D-26: the codes are shown once, so only an explicit Done (or the close button) ends the step.
  it('keeps the backup codes open on Escape and a click outside, and closes on Done', async () => {
    mockEnable.mockResolvedValue({
      data: { method: 'totp', totpURI: 'otpauth://totp/PrismOS?secret=JBSWY3DPEHPK3PXP', backupCodes: ['abcde-12345'] },
      error: null,
    });
    mockVerifyTotp.mockResolvedValue({ data: { token: 'session-token', user: {} }, error: null });
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<MfaSetupDialog open onOpenChange={onOpenChange} trigger={TRIGGER} />);

    await user.type(screen.getByLabelText('Current password'), 'correct-horse-battery-9{Enter}');
    await user.type(await screen.findByLabelText(/verification code/i), '123456{Enter}');
    expect(await screen.findByText('abcde-12345')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    const overlay = screen.getByRole('dialog').previousElementSibling;
    if (!overlay) throw new Error('the dialog has no overlay');
    await user.click(overlay);
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByText('abcde-12345')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
