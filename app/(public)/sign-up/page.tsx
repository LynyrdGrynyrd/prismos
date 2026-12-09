import { Suspense } from 'react';
import { SignUpForm } from '@/platform/auth/ui/SignUpForm';

export default function SignUpPage() {
  return (
    <main id="main-content" className="flex min-h-screen items-center justify-center bg-background">
      <Suspense>
        <SignUpForm />
      </Suspense>
    </main>
  );
}
