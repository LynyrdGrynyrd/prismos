import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { MfaSetupPageContent } from './mfa-setup-page-content';

export const metadata: Metadata = { title: 'Security Settings | PrismOS' };

export default function MfaSetupPage() {
  if (!isAuthEnabled()) notFound();
  return <MfaSetupPageContent />;
}
