'use client';

import { useState } from 'react';
import { MfaSetupDialog } from '@/components/auth/MfaSetupDialog';
import { PasskeyEnrollDialog } from '@/components/auth/PasskeyEnrollDialog';
import { Button } from '@/components/ui/button';
import { ShieldCheck, KeyRound } from 'lucide-react';

export default function MfaSetupPage() {
  const [mfaOpen, setMfaOpen] = useState(false);
  const [passkeyOpen, setPasskeyOpen] = useState(false);

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Security Settings</h1>
          <p className="text-sm text-muted-foreground">
            Strengthen your account with two-factor authentication and passkeys.
          </p>
        </div>

        <div className="space-y-3">
          <Button
            variant="outline"
            className="w-full justify-start gap-3"
            onClick={() => setMfaOpen(true)}
          >
            <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
            <div className="text-left">
              <p className="font-medium">Two-Factor Authentication</p>
              <p className="text-xs text-muted-foreground">Set up TOTP via authenticator app</p>
            </div>
          </Button>

          <Button
            variant="outline"
            className="w-full justify-start gap-3"
            onClick={() => setPasskeyOpen(true)}
          >
            <KeyRound className="h-5 w-5 shrink-0" aria-hidden="true" />
            <div className="text-left">
              <p className="font-medium">Passkeys</p>
              <p className="text-xs text-muted-foreground">
                Passwordless sign-in with biometrics or hardware key
              </p>
            </div>
          </Button>
        </div>

        <MfaSetupDialog open={mfaOpen} onOpenChange={setMfaOpen} />
        <PasskeyEnrollDialog open={passkeyOpen} onOpenChange={setPasskeyOpen} />
      </div>
    </main>
  );
}
