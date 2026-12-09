import { Suspense } from 'react';
import { SignInForm } from '@/platform/auth/ui/SignInForm';

export default function SignInPage() {
  return (
    <main id="main-content" className="flex min-h-screen items-center justify-center bg-background">
      <Suspense>
        <SignInForm />
      </Suspense>
    </main>
  );
}
