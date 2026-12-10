import type { Metadata } from 'next';
import { HydrationGate } from '@/composition/providers/HydrationGate';
import { SettingsTabs } from '@/composition/settings/SettingsTabs';

export const metadata: Metadata = {
  title: 'Settings | PrismOS',
};

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
      <HydrationGate>
        <SettingsTabs />
      </HydrationGate>
    </div>
  );
}
