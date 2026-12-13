import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { TwoFactorForm } from '@/platform/auth/ui/TwoFactorForm';

export default function TwoFactorPage() {
  if (!isAuthEnabled()) notFound();
  return (
    <main id="main-content" className="flex min-h-screen items-center justify-center bg-background">
      <Suspense>
        <TwoFactorForm />
      </Suspense>
    </main>
  );
}
