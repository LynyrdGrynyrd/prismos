import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { AuthPageShell } from '@/platform/auth/ui/AuthPageShell';
import { SignInForm } from '@/platform/auth/ui/SignInForm';

export const metadata: Metadata = { title: 'Sign In | PrismOS' };

export default function SignInPage() {
  if (!isAuthEnabled()) notFound();
  return (
    <AuthPageShell>
      <SignInForm />
    </AuthPageShell>
  );
}
