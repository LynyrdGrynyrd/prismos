'use client';

import { useAuth } from '@clerk/nextjs';
import { useEffect, useRef } from 'react';

export function SignOutCleanup() {
  const { isSignedIn } = useAuth();
  const wasSignedIn = useRef(isSignedIn);

  useEffect(() => {
    if (wasSignedIn.current && !isSignedIn) {
      Object.keys(localStorage)
        .filter((k) => k.startsWith('pic-ios-'))
        .forEach((k) => localStorage.removeItem(k));
    }

    wasSignedIn.current = isSignedIn;
  }, [isSignedIn]);

  return null;
}
