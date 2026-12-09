import type { ReactNode } from 'react';
import { StoreProvider } from '@/composition/providers/StoreProvider';
import { AppShell } from '@/composition/shell/AppShell';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell>
      <StoreProvider>{children}</StoreProvider>
    </AppShell>
  );
}
