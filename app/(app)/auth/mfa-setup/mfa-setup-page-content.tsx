'use client';

import { useEffect, useRef, useState } from 'react';
import { authClient } from '@/platform/auth/auth-client';
import { ChangePasswordDialog } from '@/platform/auth/ui/ChangePasswordDialog';
import { MfaSetupDialog } from '@/platform/auth/ui/MfaSetupDialog';
import { PasskeyEnrollDialog } from '@/platform/auth/ui/PasskeyEnrollDialog';
import { TwoFactorPasswordDialog, type TwoFactorChangeResult } from '@/platform/auth/ui/TwoFactorPasswordDialog';
import { PENDING_CLASS, usePending } from '@/platform/auth/ui/use-pending';
import { Button } from '@/shared/ui/button';
import { KeyRound, LogOut, RectangleEllipsis, ShieldCheck, ShieldOff } from 'lucide-react';
import { PageHeader } from '@/shared/components/PageHeader';
import { PreviewNotice } from '@/platform/auth/ui/PreviewNotice';
import { toast } from 'sonner';

export function MfaSetupPageContent() {
  const [mfaOpen, setMfaOpen] = useState(false);
  const [passkeyOpen, setPasskeyOpen] = useState(false);
  const { data: session, refetch } = authClient.useSession();
  // Says whether two-factor is on, and offers what fits it.
  const twoFactorOn = session?.user.twoFactorEnabled === true;
  // Verifying the setup code refreshes the session, which then says on: the setup dialog stays open
  // through its backup codes, and once it closes, focus goes to New Backup Codes in its trigger's place.
  const newCodes = useRef<HTMLButtonElement>(null);
  const focusAfterSetup = useRef(false);
  useEffect(() => {
    if (!focusAfterSetup.current || !twoFactorOn || mfaOpen) return;
    focusAfterSetup.current = false;
    newCodes.current?.focus();
  }, [twoFactorOn, mfaOpen]);

  const { pending: signingOut, run } = usePending();
  function signOutElsewhere() {
    return run(async () => {
      try {
        const { error } = await authClient.revokeOtherSessions();
        if (error) toast.error('Could not sign out everywhere else.');
        else toast.success('Signed out everywhere else');
      } catch {
        toast.error('Could not sign out everywhere else.');
      }
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Security" />
      <PreviewNotice />
      <div className="flex max-w-sm flex-col gap-3">
        {session && (
          <p className="flex items-center gap-2 text-sm font-medium">
            {twoFactorOn ? (
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            Two-factor authentication is {twoFactorOn ? 'on' : 'off'}
          </p>
        )}
        {session && (!twoFactorOn || mfaOpen) && (
          <MfaSetupDialog
            open={mfaOpen}
            onOpenChange={(open) => {
              setMfaOpen(open);
              focusAfterSetup.current = !open;
              if (!open) void refetch();
            }}
            trigger={
              <Button variant="outline" className="w-full justify-start gap-3">
                <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                Set Up Two-Factor Authentication
              </Button>
            }
          />
        )}
        {twoFactorOn && !mfaOpen && (
          <>
            <TwoFactorPasswordDialog
              title="New Backup Codes"
              confirmLabel="Make New Codes"
              trigger={
                <Button ref={newCodes} variant="outline" className="w-full justify-start gap-3">
                  <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                  New Backup Codes
                </Button>
              }
              change={async (password): Promise<TwoFactorChangeResult> => {
                const result = await authClient.twoFactor.generateBackupCodes({ password });
                if (result.error) return { error: result.error.message ?? 'Could not make new codes.' };
                return { backupCodes: result.data.backupCodes };
              }}
              onDone={() => undefined}
            />
            <TwoFactorPasswordDialog
              title="Turn off two-factor authentication?"
              confirmLabel="Turn Off"
              destructive
              trigger={
                <Button variant="outline" className="w-full justify-start gap-3">
                  <ShieldOff className="h-5 w-5 shrink-0" aria-hidden="true" />
                  Turn Off Two-Factor Authentication
                </Button>
              }
              change={async (password): Promise<TwoFactorChangeResult> => {
                const result = await authClient.twoFactor.disable({ password });
                if (result.error) return { error: result.error.message ?? 'Could not turn two-factor off.' };
                toast.success('Two-factor authentication turned off');
                return {};
              }}
              onDone={() => void refetch()}
            />
          </>
        )}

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
        <ChangePasswordDialog
          trigger={
            <Button variant="outline" className="w-full justify-start gap-3">
              <RectangleEllipsis className="h-5 w-5 shrink-0" aria-hidden="true" />
              Change Password
            </Button>
          }
        />
        <Button
          variant="outline"
          className={`w-full justify-start gap-3 ${PENDING_CLASS}`}
          aria-disabled={signingOut}
          onClick={() => void signOutElsewhere()}
        >
          <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
          Sign Out Everywhere Else
        </Button>
      </div>
    </div>
  );
}
