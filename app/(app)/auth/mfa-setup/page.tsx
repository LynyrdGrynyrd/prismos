import { notFound } from 'next/navigation';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { MfaSetupPageContent } from './mfa-setup-page-content';

export default function MfaSetupPage() {
  if (!isAuthEnabled()) notFound();
  return <MfaSetupPageContent />;
}
