import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { session, twoFactor, revokeOtherSessions, toast } = vi.hoisted(() => ({
  session: { data: { user: { twoFactorEnabled: false } } as { user: { twoFactorEnabled: boolean } } | null, refetch: vi.fn() },
  twoFactor: { enable: vi.fn(), verifyTotp: vi.fn(), disable: vi.fn(), generateBackupCodes: vi.fn() },
  revokeOtherSessions: vi.fn(),
  toast: { error: vi.fn(), success: vi.fn() },
}));
vi.mock('@/platform/auth/auth-client', () => ({
  authClient: { useSession: () => session, twoFactor, passkey: { addPasskey: vi.fn() }, changePassword: vi.fn(), revokeOtherSessions },
}));
vi.mock('sonner', () => ({ toast }));

import { MfaSetupPageContent } from '../mfa-setup-page-content';
import { metadata } from '../page';

describe('MfaSetupPageContent', () => {
  beforeEach(() => {
    session.data = { user: { twoFactorEnabled: false } };
    vi.stubGlobal('fetch', vi.fn(async () => new Response('[]', { status: 200 })));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  // A dialog that closes hands focus back to the button that opened it, never to <body>.
  it.each([
    [/set up two-factor/i, 'Escape', false],
    [/set up two-factor/i, 'Cancel', false],
    [/new backup codes/i, 'Escape', true],
    [/turn off two-factor/i, 'Cancel', true],
    [/passkeys/i, 'Escape', false],
    [/passkeys/i, 'Close', false],
    [/change password/i, 'Cancel', false],
  ])('returns focus to the %s button after %s', async (opener, how, enabled) => {
    session.data = { user: { twoFactorEnabled: enabled } };
    const user = userEvent.setup();
    render(<MfaSetupPageContent />);
    const button = screen.getByRole('button', { name: opener });

    button.focus();
    await user.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog');
    if (how === 'Escape') await user.keyboard('{Escape}');
    else {
      const close = screen.getAllByRole('button', { name: how }).find((el) => dialog.contains(el) && !el.querySelector('.sr-only'));
      await user.click(close ?? dialog);
    }

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(button).toHaveFocus());
  });

  // No tagline and no secondary lines; the nowrap line ran past a 375 px screen.
  it('names each feature on its button with no tagline or secondary line', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const user = userEvent.setup();
    const { container } = render(<MfaSetupPageContent />);

    // The one line of text is the status.
    expect([...container.querySelectorAll('p')].map((line) => line.textContent)).toEqual(['Two-factor authentication is off']);
    const twoFactor = screen.getByRole('button', { name: 'Set Up Two-Factor Authentication' });
    expect(twoFactor).toHaveTextContent(/^Set Up Two-Factor Authentication$/);
    expect(screen.getByRole('button', { name: 'Passkeys' })).toHaveTextContent(/^Passkeys$/);

    await user.click(twoFactor);
    expect(await screen.findByRole('dialog', { name: 'Enable Two-Factor Authentication' })).not.toHaveAttribute('aria-describedby');
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Passkeys' }));
    expect(await screen.findByRole('dialog', { name: 'Passkey Enrollment' })).not.toHaveAttribute('aria-describedby');
    expect(warn).not.toHaveBeenCalledWith(expect.stringMatching(/Missing `Description`/));
    warn.mockRestore();
  });

  // The page is named Security, as in the user menu, and starts at the top like other app pages.
  it('heads the page "Security" at the top of the page', () => {
    const { container } = render(<MfaSetupPageContent />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Security$/);
    expect(metadata.title).toBe('Security | PrismOS');
    expect(container.querySelector('.min-h-screen, .justify-center')).toBeNull();
  });

  // The page says whether two-factor is on; when it is, it can be turned off or given new codes.
  it('says whether two-factor is on and offers what fits: set up when off, new codes and turn off when on', () => {
    const { rerender } = render(<MfaSetupPageContent />);
    expect(screen.getByText('Two-factor authentication is off')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /new backup codes|turn off/i })).toBeNull();

    session.data = { user: { twoFactorEnabled: true } };
    rerender(<MfaSetupPageContent />);
    expect(screen.getByText('Two-factor authentication is on')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /set up/i })).toBeNull();
    expect(screen.getByRole('button', { name: 'New Backup Codes' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Turn Off Two-Factor Authentication' })).toBeInTheDocument();
  });

  it('turns two-factor off with the password, then reads the session again', async () => {
    session.data = { user: { twoFactorEnabled: true } };
    twoFactor.disable.mockResolvedValueOnce({ data: null, error: { message: 'Invalid password' } }).mockResolvedValueOnce({ data: { status: true }, error: null });
    const user = userEvent.setup();
    render(<MfaSetupPageContent />);

    await user.click(screen.getByRole('button', { name: 'Turn Off Two-Factor Authentication' }));
    const dialog = await screen.findByRole('dialog', { name: 'Turn off two-factor authentication?' });
    await user.type(within(dialog).getByLabelText('Current password'), 'wrong{Enter}');
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Invalid password'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.clear(within(dialog).getByLabelText('Current password'));
    await user.type(within(dialog).getByLabelText('Current password'), 'correct-horse-battery-9');
    await user.click(within(dialog).getByRole('button', { name: 'Turn Off' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(twoFactor.disable).toHaveBeenLastCalledWith({ password: 'correct-horse-battery-9' });
    expect(toast.success).toHaveBeenCalledWith('Two-factor authentication turned off');
    expect(session.refetch).toHaveBeenCalled();
  });

  it('makes new backup codes with the password and keeps them open until Done', async () => {
    session.data = { user: { twoFactorEnabled: true } };
    twoFactor.generateBackupCodes.mockResolvedValue({ data: { status: true, backupCodes: ['abcde-fghjk', 'mnpqr-stuvw'] }, error: null });
    const user = userEvent.setup();
    render(<MfaSetupPageContent />);

    await user.click(screen.getByRole('button', { name: 'New Backup Codes' }));
    await user.type(within(await screen.findByRole('dialog')).getByLabelText('Current password'), 'correct-horse-battery-9{Enter}');
    const dialog = await screen.findByRole('dialog', { name: 'Save Your New Backup Codes' });
    expect(dialog).toHaveTextContent('abcde-fghjk');
    expect(dialog).toHaveTextContent('mnpqr-stuvw');
    expect(twoFactor.generateBackupCodes).toHaveBeenCalledWith({ password: 'correct-horse-battery-9' });

    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: 'Save Your New Backup Codes' })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it.each([
    ['done', () => Promise.resolve({ data: { status: true }, error: null }), 'success', 'Signed out everywhere else'],
    ['refused', () => Promise.resolve({ data: null, error: { message: 'Unauthorized' } }), 'error', 'Could not sign out everywhere else.'],
    ['not answered', () => Promise.reject(new TypeError('Failed to fetch')), 'error', 'Could not sign out everywhere else.'],
  ] as const)('signs out everywhere else, and says when it is %s', async (_what, answer, kind, text) => {
    revokeOtherSessions.mockImplementation(answer);
    const user = userEvent.setup();
    render(<MfaSetupPageContent />);
    await user.click(screen.getByRole('button', { name: 'Sign Out Everywhere Else' }));
    await waitFor(() => expect(toast[kind]).toHaveBeenCalledWith(text));
    expect(revokeOtherSessions).toHaveBeenCalledTimes(1);
  });

  // Verifying the code refreshes the session, which then says two-factor is on: the dialog must stay
  // until its backup codes are closed, then hand focus to New Backup Codes, not to <body>.
  it('keeps the setup dialog through its backup codes once the session says on, then focuses New Backup Codes', async () => {
    twoFactor.enable.mockResolvedValue({ data: { method: 'totp', totpURI: 'otpauth://totp/PrismOS?secret=JBSWY3DPEHPK3PXP', backupCodes: ['abcde-fghjk'] }, error: null });
    twoFactor.verifyTotp.mockResolvedValue({ data: { status: true }, error: null });
    const user = userEvent.setup();
    const { rerender } = render(<MfaSetupPageContent />);

    await user.click(screen.getByRole('button', { name: 'Set Up Two-Factor Authentication' }));
    await user.type(screen.getByLabelText('Current password'), 'correct-horse-battery-9{Enter}');
    await user.type(await screen.findByLabelText(/verification code/i), '123456{Enter}');
    await screen.findByRole('heading', { name: 'Save Your Backup Codes' });

    session.data = { user: { twoFactorEnabled: true } };
    rerender(<MfaSetupPageContent />);
    expect(screen.getByRole('heading', { name: 'Save Your Backup Codes' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(screen.getByRole('button', { name: 'New Backup Codes' })).toHaveFocus());
  });
});
