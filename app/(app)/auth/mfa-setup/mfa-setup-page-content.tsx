'use client';

import { useState } from 'react';
import { MfaSetupDialog } from '@/platform/auth/ui/MfaSetupDialog';
import { PasskeyEnrollDialog } from '@/platform/auth/ui/PasskeyEnrollDialog';
import { Button } from '@/shared/ui/button';
import { ShieldCheck, KeyRound } from 'lucide-react';
import { PageHeader } from '@/shared/components/PageHeader';

export function MfaSetupPageContent() {
  const [mfaOpen, setMfaOpen] = useState(false);
  const [passkeyOpen, setPasskeyOpen] = useState(false);

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-1">
          <PageHeader title="Security Settings" />
          <p className="text-sm text-muted-foreground">
            Strengthen your account with two-factor authentication and passkeys.
          </p>
        </div>

        <div className="space-y-3">
          <MfaSetupDialog
            open={mfaOpen}
            onOpenChange={setMfaOpen}
            trigger={
              <Button variant="outline" className="w-full justify-start gap-3">
                <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                <div className="text-left">
                  <p className="font-medium">Two-Factor Authentication</p>
                  <p className="text-xs text-muted-foreground">Set up TOTP via authenticator app</p>
                </div>
              </Button>
            }
          />

          <PasskeyEnrollDialog
            open={passkeyOpen}
            onOpenChange={setPasskeyOpen}
            trigger={
              <Button variant="outline" className="w-full justify-start gap-3">
                <KeyRound className="h-5 w-5 shrink-0" aria-hidden="true" />
                <div className="text-left">
                  <p className="font-medium">Passkeys</p>
                  <p className="text-xs text-muted-foreground">
                    Passwordless sign-in with biometrics or hardware key
                  </p>
                </div>
              </Button>
            }
          />
        </div>
      </div>
    </div>
  );
}
