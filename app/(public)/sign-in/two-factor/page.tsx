import { notFound } from 'next/navigation';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { AuthPageShell } from '@/platform/auth/ui/AuthPageShell';
import { TwoFactorForm } from '@/platform/auth/ui/TwoFactorForm';

export default function TwoFactorPage() {
  if (!isAuthEnabled()) notFound();
  return (
    <AuthPageShell>
      <TwoFactorForm />
    </AuthPageShell>
  );
}
