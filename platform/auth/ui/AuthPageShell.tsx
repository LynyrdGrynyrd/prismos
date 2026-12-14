import { Suspense, type ReactNode } from 'react';

/** The centered page around the sign-in, two-factor and sign-up forms; Suspense lets a form read the URL. */
export function AuthPageShell({ children }: { children: ReactNode }) {
  return (
    <main id="main-content" className="flex min-h-screen items-center justify-center bg-background px-4">
      <Suspense>{children}</Suspense>
    </main>
  );
}
