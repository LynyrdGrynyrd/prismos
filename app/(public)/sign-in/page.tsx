import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { SignInForm } from '@/platform/auth/ui/SignInForm';

export default function SignInPage() {
  if (!isAuthEnabled()) notFound();
  return (
    <main id="main-content" className="flex min-h-screen items-center justify-center bg-background">
      <Suspense>
        <SignInForm />
      </Suspense>
    </main>
  );
}
