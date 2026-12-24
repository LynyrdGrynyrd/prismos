'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from '@/shared/lib/zod';
import { useRouter } from 'next/navigation';
import { authClient } from '@/platform/auth/auth-client';
import { INVITE_HEADER } from '@/platform/auth/invite-header';
import { PASSWORD_MIN } from '@/platform/auth/password';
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
import type { UserRole } from '@/platform/auth/permissions';
import { roleLabel } from './role-labels';
import { PENDING_CLASS, usePending } from './use-pending';
import { FieldError } from '@/shared/components/FieldError';

const signUpSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().min(1, 'Email is required').email('Invalid email'),
  password: z.string().min(PASSWORD_MIN, `Password must be at least ${PASSWORD_MIN} characters`),
});

type SignUpFormData = z.infer<typeof signUpSchema>;

/**
 * Sign-up: the owner's first account, or an account through a director's invite link, whose
 * role the title names.
 */
export function SignUpForm({ invite }: { invite?: { token: string; role: UserRole } }) {
  const router = useRouter();
  const { pending: isLoading, run } = usePending();
  // A refused sign-up stays on the form, announced, until the next try.
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignUpFormData>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
    },
  });

  async function onSubmit(data: SignUpFormData) {
    await run(async () => {
      setFormError(null);
      try {
        const { error } = await authClient.signUp.email(
          { name: data.name, email: data.email, password: data.password },
          invite ? { headers: { [INVITE_HEADER]: invite.token } } : undefined,
        );
        if (error) {
          setFormError(error.message ?? 'Sign up failed.');
          return;
        }
        router.push('/dashboard');
      } catch {
        setFormError('Sign up failed.');
      }
    });
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <PageHeader title={invite ? `Join as ${roleLabel(invite.role)}` : 'Create an account'} />
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              type="text"
              placeholder="Your name"
              autoComplete="name"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'name-error' : undefined}
              {...register('name')}
            />
            {errors.name && (
              <FieldError id="name-error">{errors.name.message}</FieldError>
            )}
          </div>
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
              autoComplete="new-password"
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
            {isLoading ? 'Creating account...' : 'Create Account'}
          </Button>
        </form>
      </CardContent>
      <CardFooter className="justify-center">
        <p className="text-sm text-muted-foreground">
          Already have an account?{' '}
          <Link href="/sign-in" className="text-primary underline underline-offset-4">
            Sign in
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
