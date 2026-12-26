import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getDb } from '@/db/client';
import { findPasswordLink } from '@/platform/auth/members';
import { AuthPageShell } from '@/platform/auth/ui/AuthPageShell';
import { RefusalCard } from '@/platform/auth/ui/RefusalCard';
import { ResetPasswordForm } from '@/platform/auth/ui/ResetPasswordForm';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';

export const metadata: Metadata = { title: 'Reset Password | PrismOS' };

/**
 * A director's password link, `/reset-password?token=…`. Any link that does not work gets the same answer,
 * so the page never says whether there is an account.
 */
export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!isAuthEnabled()) notFound();
  const { token } = await searchParams;
  const db = getDb();
  const works = typeof token === 'string' && db !== null && (await findPasswordLink(db, token));
  return <AuthPageShell>{works ? <ResetPasswordForm token={token} /> : <RefusalCard title="This link is not valid." />}</AuthPageShell>;
}
