'use client';

import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { authClient } from '@/lib/auth-client';
import { useRouter } from 'next/navigation';

const authEnabled = !!process.env.NEXT_PUBLIC_AUTH_ENABLED;

export function AuthGuard({ children }: { children: ReactNode }) {
  const { data: session, isPending } = authClient.useSession();
  const router = useRouter();

  useEffect(() => {
    if (authEnabled && !isPending && !session) {
      router.push('/sign-in');
    }
  }, [isPending, session, router]);

  // localStorage mode — no auth required
  if (!authEnabled) return <>{children}</>;

  if (isPending) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (!session) return null;

  return <>{children}</>;
}
