import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

const findPasswordLink = vi.hoisted(() => vi.fn());
vi.mock('@/platform/runtime/auth-flag', () => ({ isAuthEnabled: () => true }));
vi.mock('@/db/client', () => ({ getDb: () => ({}) }));
vi.mock('@/platform/auth/members', () => ({ findPasswordLink }));
vi.mock('@/platform/auth/ui/ResetPasswordForm', () => ({
  ResetPasswordForm: ({ token }: { token: string }) => <form aria-label="Password form" data-token={token} />,
}));

import ResetPasswordPage from '../page';

const open = async (params: Record<string, string | string[]>) => render(await ResetPasswordPage({ searchParams: Promise.resolve(params) }));

describe('ResetPasswordPage', () => {
  beforeEach(() => {
    findPasswordLink.mockReset().mockImplementation(async (_db: unknown, token: string) => token === 'good');
  });

  it('shows the form for a link that works', async () => {
    await open({ token: 'good' });
    expect(screen.getByRole('form', { name: 'Password form' })).toHaveAttribute('data-token', 'good');
  });

  // Used, expired, replaced and made up look alike, and none says whether an account exists.
  it.each([[{ token: 'used' }], [{}], [{ token: ['good', 'good'] }]])('shows no form for %o, and one same answer', async (params) => {
    const { container } = await open(params);
    expect(screen.getByRole('heading', { level: 1, name: 'This link is not valid.' })).toBeInTheDocument();
    expect(screen.queryByRole('form')).toBeNull();
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/sign-in');
    expect(await axe(container)).toHaveNoViolations();
  });
});
