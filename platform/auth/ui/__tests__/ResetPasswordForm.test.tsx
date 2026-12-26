import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

const { replace, resetPassword } = vi.hoisted(() => ({ replace: vi.fn(), resetPassword: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));
vi.mock('@/platform/auth/auth-client', () => ({ authClient: { resetPassword } }));

import { ResetPasswordForm } from '../ResetPasswordForm';

const NEW = 'a-new-horse-battery-10';
const field = () => screen.getByLabelText('New password');
const button = () => screen.getByRole('button', { name: 'Reset Password' });

describe('ResetPasswordForm', () => {
  beforeEach(() => {
    replace.mockReset();
    resetPassword.mockReset().mockResolvedValue({ data: { status: true }, error: null });
  });

  it("sets the password with the link's token, then goes to sign-in, which Back does not undo", async () => {
    const user = userEvent.setup();
    const { container } = render(<main><ResetPasswordForm token="link-token" /></main>);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Reset password');
    expect(field()).toHaveAttribute('autocomplete', 'new-password');
    expect(await axe(container)).toHaveNoViolations();

    await user.type(field(), `${NEW}{Enter}`);
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/sign-in'));
    expect(resetPassword).toHaveBeenCalledWith({ newPassword: NEW, token: 'link-token' });
  });

  it('keeps the password out of the address when it is sent before the page is ready', () => {
    render(<ResetPasswordForm token="link-token" />);
    expect(field().closest('form')).toHaveAttribute('method', 'post');
  });

  it('says what is wrong with a short password at its field, and sends nothing', async () => {
    const user = userEvent.setup();
    render(<ResetPasswordForm token="link-token" />);
    await user.type(field(), 'elevenchars{Enter}');
    await waitFor(() => expect(field()).toHaveAccessibleDescription('Password must be at least 12 characters'));
    expect(field()).toHaveAttribute('aria-invalid', 'true');
    expect(resetPassword).not.toHaveBeenCalled();
  });

  it.each([
    ['a link used meanwhile', { code: 'INVALID_TOKEN', message: 'Invalid token' }, 'This link is not valid.'],
    ['too many tries', { message: 'Too many requests. Please try again later.' }, 'Too many requests. Please try again later.'],
  ])('says so on the form when it is refused: %s', async (_what, error, text) => {
    resetPassword.mockResolvedValue({ data: null, error });
    const user = userEvent.setup();
    render(<ResetPasswordForm token="link-token" />);
    await user.type(field(), `${NEW}{Enter}`);
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    expect(replace).not.toHaveBeenCalled();
    expect(field()).toHaveValue(NEW);
  });

  it('says so when no answer comes, and sends once however often it is pressed', async () => {
    let fail = () => {};
    resetPassword.mockImplementation(() => new Promise((_resolve, reject) => (fail = () => reject(new TypeError('Failed to fetch')))));
    const user = userEvent.setup();
    render(<ResetPasswordForm token="link-token" />);
    await user.type(field(), NEW);
    await user.click(button());
    await user.click(button());
    await waitFor(() => expect(button()).toHaveAttribute('aria-disabled', 'true'));
    fail();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reset the password.');
    expect(resetPassword).toHaveBeenCalledTimes(1);
  });
});
