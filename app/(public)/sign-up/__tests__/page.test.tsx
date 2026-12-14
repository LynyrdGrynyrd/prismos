import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockOwnerSignUpOpen, mockFindOpenInvite } = vi.hoisted(() => ({
  mockOwnerSignUpOpen: vi.fn(),
  mockFindOpenInvite: vi.fn(),
}));

vi.mock('@/platform/runtime/auth-flag', () => ({ isAuthEnabled: () => true }));
vi.mock('@/db/client', () => ({ getDb: () => ({}) }));
vi.mock('@/platform/auth/invites', () => ({ findOpenInvite: mockFindOpenInvite }));
vi.mock('@/platform/auth/ui/owner-sign-up', () => ({ isOwnerSignUpOpen: mockOwnerSignUpOpen }));
vi.mock('@/platform/auth/ui/SignUpForm', () => ({
  SignUpForm: ({ invite }: { invite?: { token: string; role: string } }) => (
    <form aria-label="Sign-up form" data-token={invite?.token ?? ''} data-role={invite?.role ?? ''} />
  ),
}));
vi.mock('next/link', () => ({
  default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

import React from 'react';
import SignUpPage from '../page';

async function renderPage(params: Record<string, string>) {
  render(await SignUpPage({ searchParams: Promise.resolve(params) }));
}

describe('SignUpPage', () => {
  beforeEach(() => {
    mockOwnerSignUpOpen.mockReset();
    mockFindOpenInvite.mockReset();
  });

  it("shows the form for the owner's first account", async () => {
    mockOwnerSignUpOpen.mockResolvedValue(true);
    await renderPage({});
    expect(screen.getByRole('form', { name: 'Sign-up form' })).toBeInTheDocument();
  });

  // D-16: with an account in place, sign-up without an invite cannot succeed, so no form is offered.
  it('shows no form without an invite once an account exists', async () => {
    mockOwnerSignUpOpen.mockResolvedValue(false);
    await renderPage({});
    expect(screen.getByRole('heading', { level: 1, name: 'Sign-up is by invitation.' })).toBeInTheDocument();
    expect(screen.queryByRole('form')).toBeNull();
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/sign-in');
  });

  it('shows the form for an open invite, and no form for a bad one', async () => {
    mockFindOpenInvite.mockImplementation(async (_db: unknown, token: string) => (token === 'good' ? { id: 'inv-1', role: 'evaluator' } : null));
    await renderPage({ token: 'good' });
    // D-25: the form learns the invite's role, to name it.
    expect(screen.getByRole('form', { name: 'Sign-up form' })).toHaveAttribute('data-token', 'good');
    expect(screen.getByRole('form', { name: 'Sign-up form' })).toHaveAttribute('data-role', 'evaluator');

    await renderPage({ token: 'bad' });
    expect(screen.getByRole('heading', { level: 1, name: 'This invite is not valid.' })).toBeInTheDocument();
    expect(mockOwnerSignUpOpen).not.toHaveBeenCalled();
  });
});
