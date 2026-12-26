'use client';

import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { authClient } from '@/platform/auth/auth-client';
import { NewPasswordSchema } from '@/platform/auth/password';
import { FieldError } from '@/shared/components/FieldError';
import * as z from '@/shared/lib/zod';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { PENDING_CLASS, usePending } from './use-pending';

const changeSchema = z.object({
  currentPassword: z.string().min(1, 'Password is required'),
  newPassword: NewPasswordSchema,
});
const FIELDS = [
  ['currentPassword', 'Current password', 'current-password'],
  ['newPassword', 'New password', 'new-password'],
] as const;

/** Changes the member's own password; whoever else is signed in to the account is signed out. */
export function ChangePasswordDialog({ trigger }: { trigger: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
        {/* Mounted with the dialog, so what was typed goes when it closes. */}
        <ChangePasswordForm onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ChangePasswordForm({ onClose }: { onClose: () => void }) {
  const { pending, run } = usePending();
  // A refusal stays on the form, announced, until the next try.
  const [refusal, setRefusal] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof changeSchema>>({ resolver: zodResolver(changeSchema), defaultValues: { currentPassword: '', newPassword: '' } });

  function change(passwords: z.infer<typeof changeSchema>) {
    return run(async () => {
      setRefusal(null);
      try {
        const { error } = await authClient.changePassword({ ...passwords, revokeOtherSessions: true });
        if (error) {
          setRefusal(error.message ?? 'Could not change the password.');
          return;
        }
        toast.success('Password changed, and signed out everywhere else');
        onClose();
      } catch {
        setRefusal('Could not change the password.');
      }
    });
  }

  return (
    <form noValidate onSubmit={handleSubmit(change)} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Change password</DialogTitle>
      </DialogHeader>
      {FIELDS.map(([name, label, autoComplete]) => (
        <div key={name} className="flex flex-col gap-2">
          <Label htmlFor={name}>{label}</Label>
          <Input
            id={name}
            type="password"
            autoComplete={autoComplete}
            aria-invalid={Boolean(errors[name])}
            aria-describedby={errors[name] ? `${name}-error` : undefined}
            {...register(name)}
          />
          {errors[name] && <FieldError id={`${name}-error`}>{errors[name].message}</FieldError>}
        </div>
      ))}
      {refusal && (
        <p role="alert" className="text-sm text-destructive">
          {refusal}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" className={PENDING_CLASS} aria-disabled={pending}>
          Change Password
        </Button>
      </DialogFooter>
    </form>
  );
}
