import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getDb } from '@/db/client';
import { findOpenInvite } from '@/platform/auth/invites';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { AuthPageShell } from '@/platform/auth/ui/AuthPageShell';
import { SignUpForm } from '@/platform/auth/ui/SignUpForm';
import { Card, CardFooter, CardHeader } from '@/shared/ui/card';
import { PageHeader } from '@/shared/components/PageHeader';

export const metadata: Metadata = { title: 'Create Account | PrismOS' };

/** The owner's first account, or an invite link `/sign-up?token=…` (X-05): a bad token shows no form. */
export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!isAuthEnabled()) notFound();
  const { token } = await searchParams;
  const db = getDb();
  const valid = token === undefined || (typeof token === 'string' && db !== null && (await findOpenInvite(db, token)) !== null);
  return (
    <AuthPageShell>
      {valid ? (
        <SignUpForm {...(typeof token === 'string' ? { inviteToken: token } : {})} />
      ) : (
        <Card className="w-full max-w-md">
          <CardHeader>
            <PageHeader title="This invite is not valid." />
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
