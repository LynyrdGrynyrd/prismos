'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { authClient } from '@/platform/auth/auth-client';
import { NewPasswordSchema } from '@/platform/auth/password';
import { FieldError } from '@/shared/components/FieldError';
import { PageHeader } from '@/shared/components/PageHeader';
import * as z from '@/shared/lib/zod';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { PENDING_CLASS, usePending } from './use-pending';

const resetSchema = z.object({ newPassword: NewPasswordSchema });

/** A new password through a director's link, whose token stands in for the old one. Signing in, two-factor included, comes after. */
export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const { pending, run } = usePending();
  // A refusal stays on the form, announced, until the next try.
  const [refusal, setRefusal] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema), defaultValues: { newPassword: '' } });

  function reset({ newPassword }: z.infer<typeof resetSchema>) {
    return run(async () => {
      setRefusal(null);
      try {
        const { error } = await authClient.resetPassword({ newPassword, token });
        if (error) {
          setRefusal(error.code === 'INVALID_TOKEN' ? 'This link is not valid.' : (error.message ?? 'Could not reset the password.'));
          return;
        }
        // Not a push: the used link stays out of the history.
        router.replace('/sign-in');
      } catch {
        setRefusal('Could not reset the password.');
      }
    });
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <PageHeader title="Reset password" />
      </CardHeader>
      <CardContent>
        {/* post: sent before the page's script has loaded, a form's default would put the password in the address. */}
        <form method="post" noValidate onSubmit={handleSubmit(reset)} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="new-password">New password</Label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              aria-invalid={Boolean(errors.newPassword)}
              aria-describedby={errors.newPassword ? 'new-password-error' : undefined}
              {...register('newPassword')}
            />
            {errors.newPassword && <FieldError id="new-password-error">{errors.newPassword.message}</FieldError>}
          </div>
          {refusal && (
            <p role="alert" className="text-sm text-destructive">
              {refusal}
            </p>
          )}
          <Button type="submit" className={`w-full ${PENDING_CLASS}`} aria-disabled={pending}>
            Reset Password
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
