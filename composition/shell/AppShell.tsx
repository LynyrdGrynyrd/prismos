'use client';

import type { ReactNode } from 'react';
import { Header } from '@/components/shared/Header';
import { AppSidebar } from '@/components/shared/Sidebar';
import { RouteFocusManager } from '@/components/shared/RouteFocusManager';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider>
      <SidebarProvider>
        <aside aria-label="Sidebar" className="print:hidden">
          <AppSidebar />
        </aside>
        <SidebarInset>
          <div className="print:hidden">
            <Header />
          </div>
          <main id="main-content" className="min-h-[calc(100dvh-3.5rem)] p-4 md:p-6 print:ml-0! max-w-(--breakpoint-xl) mx-auto w-full">
            <RouteFocusManager />
            {children}
          </main>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
