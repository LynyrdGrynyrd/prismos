import { Suspense, type ReactNode } from 'react';
import { PreviewNotice } from './PreviewNotice';

/** The centered page around the sign-in, two-factor and sign-up forms, under the preview notice; Suspense lets a form read the URL. */
export function AuthPageShell({ children }: { children: ReactNode }) {
  return (
    <main id="main-content" className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4">
      <PreviewNotice className="w-full max-w-md" />
      <Suspense>{children}</Suspense>
    </main>
  );
}
