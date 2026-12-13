import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

const { mockPush, mockSearchParamsGet, mockVerifyTotp, mockVerifyBackupCode, mockToastError } = vi.hoisted(() => ({
  mockPush: vi.fn(),
  mockSearchParamsGet: vi.fn(),
  mockVerifyTotp: vi.fn(),
  mockVerifyBackupCode: vi.fn(),
  mockToastError: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => ({ get: mockSearchParamsGet }),
}));
vi.mock('@/platform/auth/auth-client', () => ({
  authClient: { twoFactor: { verifyTotp: mockVerifyTotp, verifyBackupCode: mockVerifyBackupCode } },
}));
vi.mock('sonner', () => ({ toast: { error: mockToastError } }));

import { TwoFactorForm } from '../TwoFactorForm';

// X-05: a two-factor account finishes signing in here, then goes where it was going.
describe('TwoFactorForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParamsGet.mockImplementation((key: string) => (key === 'callbackUrl' ? '/pipeline' : null));
    mockVerifyTotp.mockResolvedValue({ data: {}, error: null });
    mockVerifyBackupCode.mockResolvedValue({ data: {}, error: null });
  });

  it('signs in with an authenticator code and goes on to the page it came from', async () => {
    const user = userEvent.setup();
    const { container } = render(<main><TwoFactorForm /></main>);
    expect(await axe(container)).toHaveNoViolations();

    await user.type(screen.getByLabelText('Authenticator code'), '123456');
    await user.click(screen.getByRole('button', { name: 'Verify' }));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/pipeline'));
    expect(mockVerifyTotp).toHaveBeenCalledWith({ code: '123456' });
  });

  it('takes a backup code instead', async () => {
    const user = userEvent.setup();
    render(<TwoFactorForm />);

    await user.click(screen.getByRole('button', { name: 'Use a backup code' }));
    await user.type(screen.getByLabelText('Backup code'), 'ab12-cd34');
    await user.click(screen.getByRole('button', { name: 'Verify' }));

    await waitFor(() => expect(mockVerifyBackupCode).toHaveBeenCalledWith({ code: 'ab12-cd34' }));
    expect(mockPush).toHaveBeenCalledWith('/pipeline');
  });

  it('stays on the page when the code is refused', async () => {
    mockVerifyTotp.mockResolvedValue({ data: null, error: { message: 'Invalid code', status: 401 } });
    const user = userEvent.setup();
    render(<TwoFactorForm />);

    await user.type(screen.getByLabelText('Authenticator code'), '000000');
    await user.click(screen.getByRole('button', { name: 'Verify' }));

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith('Invalid code. Try again.'));
    expect(mockPush).not.toHaveBeenCalled();
  });
});
