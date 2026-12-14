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
        <PageHeader title="Security Settings" />

        <div className="space-y-3">
          <MfaSetupDialog
            open={mfaOpen}
            onOpenChange={setMfaOpen}
            trigger={
              <Button variant="outline" className="w-full justify-start gap-3">
                <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                Two-Factor Authentication
              </Button>
            }
          />

          <PasskeyEnrollDialog
            open={passkeyOpen}
            onOpenChange={setPasskeyOpen}
            trigger={
              <Button variant="outline" className="w-full justify-start gap-3">
                <KeyRound className="h-5 w-5 shrink-0" aria-hidden="true" />
                Passkeys
              </Button>
            }
          />
        </div>
      </div>
    </div>
  );
}
