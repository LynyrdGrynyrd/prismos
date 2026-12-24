'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useId } from 'react';
import dynamic from 'next/dynamic';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { Compass } from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from '@/shared/ui/sidebar';
import { BrandMark } from '@/shared/components/BrandMark';
import { APP_VERSION } from '@/shared/lib/app-version';
import { activeHref, NAV_GROUPS } from './nav';

// Its auth client sets up plugins when imported, so it loads only when auth is on and it renders.
const UserMenu = dynamic(() => import('@/platform/auth/ui/UserMenu').then((mod) => mod.UserMenu), { ssr: false });

export function AppSidebar() {
  const pathname = usePathname();
  const current = activeHref(pathname);
  const groupId = useId();
  const { isMobile, setOpenMobile } = useSidebar();
  // On a phone the sidebar is a sheet over the page: choosing a page closes it (A-03).
  const closeSheet = () => setOpenMobile(false);

  return (
    <Sidebar collapsible="icon" variant="sidebar">
      <SidebarHeader>
        {/* Named for when the sidebar collapses to icons and the name is hidden. Collapsed, the rail is
            3rem: the 2rem tile fits only without the link's side padding (A-34). */}
        <Link
          href="/dashboard"
          aria-label="PrismOS"
          onClick={closeSheet}
          className="flex items-center gap-2 px-2 py-2 group-data-[collapsible=icon]:px-0"
        >
          <BrandMark className="h-8 w-8" />
          <span className="font-semibold text-sm group-data-[collapsible=icon]:hidden">
            PrismOS
          </span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="Main navigation">
          {NAV_GROUPS.map((group, i) => (
            <SidebarGroup key={group.label ?? 'app'} className="py-1">
              {group.label && <SidebarGroupLabel id={`${groupId}-${i}`}>{group.label}</SidebarGroupLabel>}
              <SidebarGroupContent>
                <SidebarMenu {...(group.label && { 'aria-labelledby': `${groupId}-${i}` })}>
                  {group.items.map(({ title, href, icon: Icon }) => (
                    <SidebarMenuItem key={href}>
                      <SidebarMenuButton
                        asChild
                        isActive={href === current}
                        // The sheet always shows names; a hidden tooltip there would take the first Escape (A-04).
                        {...(isMobile ? {} : { tooltip: title })}
                        aria-label={title}
                      >
                        <Link href={href} onClick={closeSheet} {...(href === current && { 'aria-current': pathname === href ? ('page' as const) : true })}>
                          <Icon />
                          <span>{title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>
      <SidebarFooter>
        {/* The tour, from every page: it starts on the dashboard (A-06). */}
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild {...(isMobile ? {} : { tooltip: 'Take a Tour' })} aria-label="Take a Tour">
              <Link href="/dashboard?tour" onClick={closeSheet}>
                <Compass />
                <span>Take a Tour</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        {isAuthEnabled() && (
          <div className="px-2 pb-1">
            <UserMenu />
          </div>
        )}
        <div className="space-y-1 px-2 pb-2 text-xs text-sidebar-foreground/60 group-data-[collapsible=icon]:hidden">
          <p>
            Based on Cooper&apos;s published frameworks
          </p>
          <div className="flex items-center gap-2">
            <a
              href="https://github.com/LynyrdGrynyrd/prismos"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 text-sidebar-foreground/70 hover:text-sidebar-foreground"
            >
              GitHub
            </a>
            <span>&middot;</span>
            <span>v{APP_VERSION}</span>
          </div>
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
