import type { Metadata } from 'next';
import { HydrationGate } from '@/composition/providers/HydrationGate';
import { SettingsTabs } from '@/composition/settings/SettingsTabs';
import { PreviewNotice } from '@/platform/auth/ui/PreviewNotice';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { PageHeader } from '@/shared/components/PageHeader';

export const metadata: Metadata = {
  title: 'Settings | PrismOS',
};

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Settings" />
      {isAuthEnabled() && <PreviewNotice />}
      <HydrationGate>
        <SettingsTabs />
      </HydrationGate>
    </div>
  );
}
