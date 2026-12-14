'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { copyToClipboard } from '@/shared/lib/clipboard';
import { BackupCodeGrid } from './BackupCodeGrid';
import { PENDING_CLASS, usePending } from './use-pending';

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

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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

  async function copyCodes(list: string[]) {
    if (await copyToClipboard(list.join('\n'))) toast.success('Backup codes copied to clipboard');
    else toast.error('Failed to copy codes');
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
          <form className="grid gap-4" onSubmit={submit}>
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
            </DialogHeader>
            <div className="flex flex-col gap-2 py-2">
              <Label htmlFor="two-factor-password">Current password</Label>
              <Input
                id="two-factor-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={close}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!password}
                aria-disabled={pending}
                className={`${PENDING_CLASS}${destructive ? ' bg-destructive text-destructive-foreground hover:bg-destructive/90' : ''}`}
              >
                {confirmLabel}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Save Your New Backup Codes</DialogTitle>
              <DialogDescription>The old codes no longer work. Each new code works once.</DialogDescription>
            </DialogHeader>
            <BackupCodeGrid codes={codes} />
            <DialogFooter>
              <Button variant="outline" onClick={() => void copyCodes(codes)}>
                Copy Codes
              </Button>
              <Button
                onClick={() => {
                  close();
                  onDone();
                }}
              >
                Done
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
