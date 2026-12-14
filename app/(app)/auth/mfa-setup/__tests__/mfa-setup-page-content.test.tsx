import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/platform/auth/auth-client', () => ({
  authClient: { twoFactor: { enable: vi.fn(), verifyTotp: vi.fn() }, passkey: { addPasskey: vi.fn() } },
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { MfaSetupPageContent } from '../mfa-setup-page-content';
import { metadata } from '../page';

describe('MfaSetupPageContent', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('[]', { status: 200 })));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // D-10: a dialog that closes hands focus back to the button that opened it, never to <body>.
  it.each([
    [/two-factor authentication/i, 'Escape'],
    [/two-factor authentication/i, 'Cancel'],
    [/passkeys/i, 'Escape'],
    [/passkeys/i, 'Close'],
  ])('returns focus to the %s button after %s', async (opener, how) => {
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

  // D-13, D-23: no tagline and no secondary lines; the nowrap line ran past a 375 px screen.
  it('names each feature on its button with no tagline or secondary line', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const user = userEvent.setup();
    const { container } = render(<MfaSetupPageContent />);

    expect(container.querySelectorAll('p')).toHaveLength(0);
    const twoFactor = screen.getByRole('button', { name: 'Two-Factor Authentication' });
    expect(twoFactor).toHaveTextContent(/^Two-Factor Authentication$/);
    expect(screen.getByRole('button', { name: 'Passkeys' })).toHaveTextContent(/^Passkeys$/);

    await user.click(twoFactor);
    expect(await screen.findByRole('dialog', { name: 'Enable Two-Factor Authentication' })).not.toHaveAttribute('aria-describedby');
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Passkeys' }));
    expect(await screen.findByRole('dialog', { name: 'Passkey Enrollment' })).not.toHaveAttribute('aria-describedby');
    expect(warn).not.toHaveBeenCalledWith(expect.stringMatching(/Missing `Description`/));
    warn.mockRestore();
  });

  // D-24: the page is named Security, as in the user menu, and starts at the top like other app pages.
  it('heads the page "Security" at the top of the page', () => {
    const { container } = render(<MfaSetupPageContent />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Security$/);
    expect(metadata.title).toBe('Security | PrismOS');
    expect(container.querySelector('.min-h-screen, .justify-center')).toBeNull();
  });
});
