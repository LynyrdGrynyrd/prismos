'use client';

import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogTrigger } from '@/shared/ui/dialog';
import { BackupCodesStep, PasswordStep } from './TwoFactorSteps';
import { usePending } from './use-pending';

/** What a two-factor change answered: an error to show, or the new backup codes, if it makes any. */
export type TwoFactorChangeResult = { error: string } | { backupCodes?: string[] };

interface TwoFactorPasswordDialogProps {
  trigger: ReactNode;
  title: string;
  confirmLabel: string;
  /** Styles the confirm as destructive: turning two-factor off weakens the account. */
  destructive?: boolean;
  /** Runs the change with the account's password, which Better Auth asks for (D-14). */
  change: (password: string) => Promise<TwoFactorChangeResult>;
  /** After a change without codes, or once its codes are closed. */
  onDone: () => void;
}

/**
 * A two-factor change behind the account's password (D-14): turning it off, or new backup codes,
 * which are then shown once and stay open until Done, as when two-factor is set up (D-26).
 */
export function TwoFactorPasswordDialog({ trigger, title, confirmLabel, destructive, change, onDone }: TwoFactorPasswordDialogProps) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [codes, setCodes] = useState<string[] | null>(null);
  const { pending, run } = usePending();

  function close() {
    setOpen(false);
    setPassword('');
    setCodes(null);
  }

  function submit() {
    if (!password) return;
    void run(async () => {
      const result = await change(password);
      if ('error' in result) {
        toast.error(result.error);
        return;
      }
      if (result.backupCodes) {
        setCodes(result.backupCodes);
        return;
      }
      close();
      onDone();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : codes === null && close())}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        className="sm:max-w-md"
        {...(codes === null ? { 'aria-describedby': undefined } : {})}
        // New codes are shown once: a stray Escape or click outside must not lose them (D-26).
        onEscapeKeyDown={(event) => codes !== null && event.preventDefault()}
        onInteractOutside={(event) => codes !== null && event.preventDefault()}
      >
        {codes === null ? (
          <PasswordStep
            title={title}
            password={password}
            onPasswordChange={setPassword}
            pending={pending}
            submitLabel={confirmLabel}
            destructive={destructive}
            onCancel={close}
            onSubmit={submit}
          />
        ) : (
          <BackupCodesStep
            title="Save Your New Backup Codes"
            description="The old codes no longer work. Each new code works once."
            codes={codes}
            onDone={() => {
              close();
              onDone();
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
