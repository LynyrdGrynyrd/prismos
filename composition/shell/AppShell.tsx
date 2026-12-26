'use client';

import { Suspense, type ReactNode } from 'react';
import { ClickFocus } from './ClickFocus';
import { Header } from './Header';
import { AppSidebar } from './Sidebar';
import { OfflineSupport } from './OfflineSupport';
import { RouteFocusManager } from './RouteFocusManager';
import { LoadErrorBanner } from '@/composition/data/ui/LoadErrorBanner';
import { StorageErrorBanner } from '@/composition/data/ui/StorageErrorBanner';
import { GuidedTour } from '@/modules/onboarding/ui/GuidedTour';
import { SidebarInset, SidebarProvider } from '@/shared/ui/sidebar';
import { TooltipProvider } from '@/shared/ui/tooltip';

export function AppShell({ children, frameworkNames }: { children: ReactNode; frameworkNames: Readonly<Record<string, string>> }) {
  return (
    <TooltipProvider>
      <SidebarProvider>
        <aside aria-label="Sidebar" className="print:hidden">
          <AppSidebar />
        </aside>
        <SidebarInset>
          <div className="print:hidden">
            <Header frameworkNames={frameworkNames} />
          </div>
          <main id="main-content" className="min-h-[calc(100dvh-3.5rem)] p-4 md:p-6 print:ml-0! max-w-(--breakpoint-xl) has-data-wide:max-w-none mx-auto w-full">
            <RouteFocusManager />
            <ClickFocus />
            <LoadErrorBanner />
            <StorageErrorBanner />
            {children}
          </main>
        </SidebarInset>
        <Suspense fallback={null}>
          <GuidedTour />
        </Suspense>
        <OfflineSupport />
      </SidebarProvider>
    </TooltipProvider>
  );
}
