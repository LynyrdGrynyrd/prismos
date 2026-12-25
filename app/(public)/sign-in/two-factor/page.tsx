import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { AuthPageShell } from '@/platform/auth/ui/AuthPageShell';
import { TwoFactorForm } from '@/platform/auth/ui/TwoFactorForm';
import { Toaster } from '@/shared/ui/sonner';

export const metadata: Metadata = { title: 'Two-Factor Sign-In | PrismOS' };

export default function TwoFactorPage() {
  if (!isAuthEnabled()) notFound();
  return (
    <AuthPageShell>
      <TwoFactorForm />
      <Toaster />
    </AuthPageShell>
  );
}
