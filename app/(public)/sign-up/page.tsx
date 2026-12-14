import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getDb } from '@/db/client';
import { findOpenInvite } from '@/platform/auth/invites';
import type { UserRole } from '@/platform/auth/permissions';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { AuthPageShell } from '@/platform/auth/ui/AuthPageShell';
import { isOwnerSignUpOpen } from '@/platform/auth/ui/owner-sign-up';
import { SignUpForm } from '@/platform/auth/ui/SignUpForm';
import { Card, CardFooter, CardHeader } from '@/shared/ui/card';
import { PageHeader } from '@/shared/components/PageHeader';

export const metadata: Metadata = { title: 'Create Account | PrismOS' };

/**
 * The owner's first account, or an invite link `/sign-up?token=…` (X-05). A bad token, or no token
 * once an account exists, shows no form: that sign-up cannot succeed (D-16).
 */
export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!isAuthEnabled()) notFound();
  const { token } = await searchParams;
  const db = getDb();
  let refusal: string | null = null;
  let invite: { token: string; role: UserRole } | null = null;
  if (token === undefined) {
    if (!(await isOwnerSignUpOpen())) refusal = 'Sign-up is by invitation.';
  } else if (typeof token === 'string' && db !== null) {
    const open = await findOpenInvite(db, token);
    if (open) invite = { token, role: open.role };
  }
  if (token !== undefined && invite === null) refusal = 'This invite is not valid.';
  return (
    <AuthPageShell>
      {refusal === null ? (
        <SignUpForm {...(invite ? { invite } : {})} />
      ) : (
        <Card className="w-full max-w-md">
          <CardHeader>
            <PageHeader title={refusal} />
          </CardHeader>
          <CardFooter className="justify-center">
            <Link href="/sign-in" className="text-sm text-primary underline underline-offset-4">
              Sign in
            </Link>
          </CardFooter>
        </Card>
      )}
    </AuthPageShell>
  );
}
