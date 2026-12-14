import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const { mockOwnerSignUpOpen } = vi.hoisted(() => ({ mockOwnerSignUpOpen: vi.fn() }));

vi.mock('@/platform/runtime/auth-flag', () => ({ isAuthEnabled: () => true }));
vi.mock('@/platform/auth/ui/owner-sign-up', () => ({ isOwnerSignUpOpen: mockOwnerSignUpOpen }));
vi.mock('@/platform/auth/ui/SignInForm', () => ({
  SignInForm: ({ signUpOpen }: { signUpOpen: boolean }) => <p>{signUpOpen ? 'sign-up open' : 'sign-up closed'}</p>,
}));

import SignInPage from '../page';

// D-16: the sign-in page links to sign-up only while the owner's account does not exist.
describe('SignInPage', () => {
  it.each([
    [true, 'sign-up open'],
    [false, 'sign-up closed'],
  ])('passes whether sign-up is open (%s) to the form', async (open, text) => {
    mockOwnerSignUpOpen.mockResolvedValue(open);
    render(await SignInPage());
    expect(screen.getByText(text)).toBeInTheDocument();
  });
});
