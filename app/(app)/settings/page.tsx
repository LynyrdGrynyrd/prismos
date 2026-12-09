import type { Metadata } from 'next';
import { SettingsTabs } from '@/composition/settings/SettingsTabs';

export const metadata: Metadata = {
  title: 'Settings | PrismOS',
};

export default function SettingsPage() {
  return <SettingsTabs />;
}
