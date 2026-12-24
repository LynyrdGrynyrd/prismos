'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from '@/shared/lib/zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { authClient } from '@/platform/auth/auth-client';
import { safeCallbackUrl } from '@/platform/auth/safe-callback-url';
import Link from 'next/link';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from '@/shared/ui/card';
import { PageHeader } from '@/shared/components/PageHeader';
import { PENDING_CLASS, usePending } from './use-pending';
import { FieldError } from '@/shared/components/FieldError';

// Sign-in checks only that the fields are filled: the server judges the password (D-08).
const signInSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Invalid email'),
  password: z.string().min(1, 'Password is required'),
});

type SignInFormData = z.infer<typeof signInSchema>;

/**
 * The browser fails a cancelled prompt and a missing passkey alike (NotAllowedError), and Better
 * Auth reports every failed ceremony as "Auth cancelled" with AUTH_CANCELLED or a WebAuthn ERROR_*
 * code. Say what happened and what to do instead (D-28).
 */
const PASSKEY_NOT_USED = 'No passkey was used. Sign in with your password, or try again.';
const isCeremonyFailure = (code: string | undefined) => code === 'AUTH_CANCELLED' || code?.startsWith('ERROR_') === true;

/** `signUpOpen`: the owner's account does not exist yet, so the sign-up link can lead somewhere (D-16). */
export function SignInForm({ signUpOpen }: { signUpOpen: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { pending: isLoading, run } = usePending();
  // A refused sign-in stays on the form, announced, until the next try (D-08).
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignInFormData>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(data: SignInFormData) {
    await run(async () => {
      setFormError(null);
      try {
        const { data: signedIn, error } = await authClient.signIn.email({
          email: data.email,
          password: data.password,
        });
        if (error) {
          setFormError(error.message ?? 'Sign in failed. Check your credentials.');
          return;
        }
        const callbackUrl = searchParams.get('callbackUrl');
        // A two-factor account finishes on the code page, which keeps where it was going (X-05).
        if (signedIn && 'twoFactorRedirect' in signedIn) {
          router.push(callbackUrl ? `/sign-in/two-factor?callbackUrl=${encodeURIComponent(callbackUrl)}` : '/sign-in/two-factor');
          return;
        }
        router.push(safeCallbackUrl(callbackUrl));
      } catch {
        setFormError('Sign in failed. Check your credentials.');
      }
    });
  }

  async function signInWithPasskey() {
    setFormError(null);
    try {
      const { error } = await authClient.signIn.passkey();
      if (error) {
        const code = 'code' in error ? error.code : undefined;
        setFormError(isCeremonyFailure(code) ? PASSKEY_NOT_USED : (error.message ?? 'Passkey authentication failed.'));
        return;
      }
      router.push(safeCallbackUrl(searchParams.get('callbackUrl')));
    } catch {
      setFormError('Passkey authentication failed.');
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <PageHeader title="Sign in" />
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'email-error' : undefined}
              {...register('email')}
            />
            {errors.email && (
              <FieldError id="email-error">{errors.email.message}</FieldError>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? 'password-error' : undefined}
              {...register('password')}
            />
            {errors.password && (
              <FieldError id="password-error">{errors.password.message}</FieldError>
            )}
          </div>
          {formError && (
            <p role="alert" className="text-sm text-destructive">
              {formError}
            </p>
          )}
          <Button type="submit" className={`w-full ${PENDING_CLASS}`} aria-disabled={isLoading}>
            {isLoading ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>
        <div className="relative my-4">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-card px-2 text-muted-foreground">Or</span>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={signInWithPasskey}
        >
          Sign in with Passkey
        </Button>
      </CardContent>
      {signUpOpen && (
        <CardFooter className="justify-center">
          <p className="text-sm text-muted-foreground">
            Don&apos;t have an account?{' '}
            <Link href="/sign-up" className="text-primary underline underline-offset-4">
              Sign up
            </Link>
          </p>
        </CardFooter>
      )}
    </Card>
  );
}
