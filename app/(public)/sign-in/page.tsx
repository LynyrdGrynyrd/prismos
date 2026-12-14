import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { AuthPageShell } from '@/platform/auth/ui/AuthPageShell';
import { isOwnerSignUpOpen } from '@/platform/auth/ui/owner-sign-up';
import { SignInForm } from '@/platform/auth/ui/SignInForm';

export const metadata: Metadata = { title: 'Sign In | PrismOS' };

export default async function SignInPage() {
  if (!isAuthEnabled()) notFound();
  return (
    <AuthPageShell>
      <SignInForm signUpOpen={await isOwnerSignUpOpen()} />
    </AuthPageShell>
  );
}
