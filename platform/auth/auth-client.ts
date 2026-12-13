'use client';

import { createAuthClient } from 'better-auth/react';
import { passkeyClient } from '@better-auth/passkey/client';
import { twoFactorClient } from 'better-auth/client/plugins';

export const authClient = createAuthClient({
  plugins: [
    passkeyClient(),
    twoFactorClient({
      // A two-factor account finishes signing in on its own page, keeping where it was going (X-05).
      onTwoFactorRedirect() {
        window.location.assign(`/sign-in/two-factor${window.location.search}`);
      },
    }),
  ],
});
