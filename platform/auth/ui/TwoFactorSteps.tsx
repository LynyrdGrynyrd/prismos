'use client';

import { useId, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { copyToClipboard } from '@/shared/lib/clipboard';
import { BackupCodeGrid } from './BackupCodeGrid';
import { PENDING_CLASS } from './use-pending';

interface PasswordStepProps {
  title: string;
  password: string;
  onPasswordChange: (password: string) => void;
  pending: boolean;
  submitLabel: ReactNode;
  /** Styles the submit as destructive: turning two-factor off weakens the account. */
  destructive?: boolean | undefined;
  onCancel: () => void;
  onSubmit: () => void;
}

/** A two-factor change starts with the account's password, which Better Auth asks for (X-05, D-14). A form, so Enter submits it (D-15). */
export function PasswordStep({ title, password, onPasswordChange, pending, submitLabel, destructive, onCancel, onSubmit }: PasswordStepProps) {
  const inputId = useId();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }
  return (
    <form className="grid gap-4" onSubmit={submit}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
      </DialogHeader>
      <div className="flex flex-col gap-2 py-2">
        <Label htmlFor={inputId}>Current password</Label>
        <Input
          id={inputId}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => onPasswordChange(event.target.value)}
        />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={!password}
          aria-disabled={pending}
          variant={destructive ? 'destructive' : 'default'}
          className={PENDING_CLASS}
        >
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}

interface BackupCodesStepProps {
  title: string;
  description: string;
  codes: string[];
  /** Shown in place of the codes when there are none. */
  empty?: ReactNode;
  onDone: () => void;
}

/** Backup codes, shown once, to copy or write down; the dialog stays open until Done (D-26). */
export function BackupCodesStep({ title, description, codes, empty, onDone }: BackupCodesStepProps) {
  async function copyCodes() {
    if (await copyToClipboard(codes.join('\n'))) toast.success('Backup codes copied to clipboard');
    else toast.error('Failed to copy codes');
  }
  return (
    <>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <div className="space-y-4 py-2">{codes.length > 0 ? <BackupCodeGrid codes={codes} /> : empty}</div>
      <DialogFooter>
        {codes.length > 0 && (
          <Button variant="outline" onClick={() => void copyCodes()}>
            Copy Codes
          </Button>
        )}
        <Button onClick={onDone}>Done</Button>
      </DialogFooter>
    </>
  );
}
