import type { ReactNode } from 'react';
import { StoreProvider } from '@/components/providers/StoreProvider';
import { AppShell } from '@/components/shared/AppShell';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell>
      <StoreProvider>{children}</StoreProvider>
    </AppShell>
  );
}
