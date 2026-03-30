'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Header } from '@/components/shared/Header';
import { AppSidebar } from '@/components/shared/Sidebar';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { RouteFocusManager } from '@/components/shared/RouteFocusManager';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';

/** Routes that should render without the app shell (auth pages, landing). */
const SHELL_BYPASS_ROUTES = ['/sign-in', '/sign-up'];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  const isBypass =
    pathname === '/' ||
    SHELL_BYPASS_ROUTES.some((route) => pathname.startsWith(route));

  if (isBypass) {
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
        </div>
        <main id="main-content" className="min-h-[calc(100dvh-3.5rem)] p-4 md:p-6 print:!ml-0 max-w-screen-xl mx-auto w-full">
          <RouteFocusManager />
          <AuthGuard>{children}</AuthGuard>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
