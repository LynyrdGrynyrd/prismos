'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Header } from '@/components/shared/Header';
import { HealthStrip } from '@/components/shared/HealthStrip';
import { AppSidebar } from '@/components/shared/Sidebar';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';

const AUTH_ROUTES = ['/sign-in', '/sign-up'];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isAuthRoute = AUTH_ROUTES.some((route) => pathname.startsWith(route));

  if (isAuthRoute) {
    return <>{children}</>;
  }

  return (
    <SidebarProvider>
      <div className="print:hidden">
        <AppSidebar />
      </div>
      <SidebarInset>
        <div className="print:hidden">
          <Header />
          <HealthStrip />
        </div>
        <main className="min-h-[calc(100dvh-6.5rem)] p-4 md:p-6 print:!ml-0">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
