'use client';

import { Fragment, useState, type FormEvent, type ReactNode } from 'react';
import { authClient } from '@/platform/auth/auth-client';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { copyToClipboard } from '@/shared/lib/clipboard';
import { PENDING_CLASS, usePending } from './use-pending';

interface MfaSetupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The button that opens the dialog; focus returns to it on close (D-10). */
  trigger?: ReactNode;
}

type Step = 'qr' | 'verify' | 'backup';

/** The base32 secret of an otpauth:// URI, or the whole URI when it names none. */
function extractSecret(uri: string): string {
  return uri.match(/secret=([A-Z2-7]+)/i)?.[1] ?? uri;
}

/** Each step is a form, so Enter in its field submits it (D-15). */
function submit(action: () => Promise<void>) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void action();
  };
}

export function MfaSetupDialog({ open, onOpenChange, trigger }: MfaSetupDialogProps) {
  const [step, setStep] = useState<Step>('qr');
  const [totpUri, setTotpUri] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [verifyCode, setVerifyCode] = useState('');
  const [password, setPassword] = useState('');
  const { pending: loading, run } = usePending();

  function enableTwoFactor() {
    // Back keeps the secret: enabling again would replace the one already in the authenticator (D-15).
    if (totpUri) {
      setStep('verify');
      return Promise.resolve();
    }
    return run(async () => {
      try {
        // Better Auth turns two-factor on only with the account's password (X-05).
        const result = await authClient.twoFactor.enable({ password });
        if (result?.data?.method === 'totp') {
          setTotpUri(result.data.totpURI);
          // Shown once the code is verified; verifying returns no codes (X-05).
          setBackupCodes(result.data.backupCodes);
          setStep('verify');
        } else {
          toast.error(result?.error?.message ?? 'Failed to enable 2FA');
        }
      } catch {
        toast.error('Failed to enable 2FA');
      }
    });
  }

  function verifyTwoFactor() {
    if (verifyCode.length !== 6) {
      toast.error('Enter a 6-digit code');
      return Promise.resolve();
    }
    return run(async () => {
      try {
        const result = await authClient.twoFactor.verifyTotp({ code: verifyCode });
        if (result.error) {
          toast.error('Invalid code. Try again.');
          return;
        }
        setStep('backup');
        toast.success('Two-factor authentication enabled!');
      } catch {
        toast.error('Invalid code. Try again.');
      }
    });
  }

  async function copyBackupCodes() {
    if (await copyToClipboard(backupCodes.join('\n'))) toast.success('Backup codes copied to clipboard');
    else toast.error('Failed to copy codes');
  }

  function handleClose() {
    setStep('qr');
    setTotpUri('');
    setBackupCodes([]);
    setVerifyCode('');
    setPassword('');
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : handleClose())}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      {/* The password step has no description (D-23); the later steps' descriptions are instructions. */}
      <DialogContent
        className="sm:max-w-md"
        {...(step === 'qr' ? { 'aria-describedby': undefined } : {})}
        // The backup codes are shown once: a stray Escape or click outside must not lose them (D-26).
        onEscapeKeyDown={(event) => step === 'backup' && event.preventDefault()}
        onInteractOutside={(event) => step === 'backup' && event.preventDefault()}
      >
        {step === 'qr' && (
          <form className="grid gap-4" onSubmit={submit(enableTwoFactor)}>
            <DialogHeader>
              <DialogTitle>Enable Two-Factor Authentication</DialogTitle>
            </DialogHeader>
            <div className="flex flex-col gap-2 py-2">
              <Label htmlFor="mfa-password">Current password</Label>
              <Input
                id="mfa-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={!password} aria-disabled={loading} className={PENDING_CLASS}>
                {loading ? 'Generating...' : 'Generate Secret'}
              </Button>
            </DialogFooter>
          </form>
        )}

        {step === 'verify' && (
          <form className="grid gap-4" onSubmit={submit(verifyTwoFactor)}>
            <DialogHeader>
              <DialogTitle>Add Secret Key</DialogTitle>
              <DialogDescription>
                Add this secret key to your authenticator app, then enter the 6-digit code.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="rounded-md bg-muted p-3">
                <p className="text-xs font-medium text-muted-foreground mb-1">TOTP Secret</p>
                {/* Groups of 4 to type by hand; <wbr> and margins add no characters to a copy (D-15). */}
                <p className="font-mono text-sm select-all">
                  {extractSecret(totpUri).match(/.{1,4}/g)?.map((group, index) => (
                    <Fragment key={index}>
                      {index > 0 && <wbr />}
                      <span className="mr-2">{group}</span>
                    </Fragment>
                  ))}
                </p>
              </div>
              <div className="space-y-2">
                <label htmlFor="totp-code" className="block text-sm font-medium">
                  Verification Code
                </label>
                <Input
                  id="totp-code"
                  placeholder="000000"
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  maxLength={6}
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, ''))}
                  className="font-mono tracking-widest text-center text-lg"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setStep('qr')}>
                Back
              </Button>
              <Button type="submit" disabled={verifyCode.length !== 6} aria-disabled={loading} className={PENDING_CLASS}>
                {loading ? 'Verifying...' : 'Verify & Enable'}
              </Button>
            </DialogFooter>
          </form>
        )}

        {step === 'backup' && (
          <>
            <DialogHeader>
              <DialogTitle>Save Your Backup Codes</DialogTitle>
              <DialogDescription>
                Store these codes somewhere safe. Each code can only be used once if you lose
                access to your authenticator.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              {backupCodes.length > 0 ? (
                <div className="rounded-md bg-muted p-3 grid grid-cols-2 gap-1">
                  {backupCodes.map((code) => (
                    <span key={code} className="font-mono text-sm">
                      {code}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  2FA is enabled. No backup codes were returned. Ask a director for help.
                </p>
              )}
            </div>
            <DialogFooter>
              {backupCodes.length > 0 && (
                <Button variant="outline" onClick={() => void copyBackupCodes()}>
                  Copy Codes
                </Button>
              )}
              <Button onClick={handleClose}>Done</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
