import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { SignUpForm } from '@/platform/auth/ui/SignUpForm';

export default function SignUpPage() {
  if (!isAuthEnabled()) notFound();
  return (
    <main id="main-content" className="flex min-h-screen items-center justify-center bg-background">
      <Suspense>
        <SignUpForm />
      </Suspense>
    </main>
  );
}
