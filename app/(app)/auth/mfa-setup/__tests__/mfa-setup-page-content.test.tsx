import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/platform/auth/auth-client', () => ({
  authClient: { twoFactor: { enable: vi.fn(), verifyTotp: vi.fn() }, passkey: { addPasskey: vi.fn() } },
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { MfaSetupPageContent } from '../mfa-setup-page-content';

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
});
