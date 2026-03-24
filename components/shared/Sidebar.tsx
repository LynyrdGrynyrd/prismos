'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  CircleDollarSign,
  KanbanSquare,
  Landmark,
  LayoutDashboard,
  Lightbulb,
  LineChart,
  ScrollText,
  Handshake,
  ShieldAlert,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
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
} from '@/components/ui/sidebar';
import { useStore } from '@/store';

type NavItem = {
  title: string;
  href: string;
  icon: typeof LayoutDashboard;
  showBadge?: boolean;
};

const primaryItems: NavItem[] = [
  { title: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { title: 'Pipeline', href: '/pipeline', icon: KanbanSquare },
  { title: 'Risk & Gates', href: '/risk', icon: ShieldAlert },
  { title: 'Impact', href: '/impact', icon: LineChart },
  { title: 'Governance', href: '/governance', icon: Landmark },
  { title: 'Reports', href: '/reports', icon: ScrollText },
  { title: 'Partners', href: '/partners', icon: Handshake },
];

const secondaryItems: NavItem[] = [
  { title: 'Funding Sources', href: '/funding', icon: CircleDollarSign },
  { title: 'Ideas', href: '/ideas', icon: Lightbulb, showBadge: true },
];

export function AppSidebar() {
  const pathname = usePathname();
  const ideaCount = useStore((state) => state.ideas.length);

  return (
    <Sidebar collapsible="icon" variant="sidebar">
      <SidebarHeader>
        <Link href="/dashboard" className="flex items-center gap-2 px-2 py-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
            P
          </span>
          <span className="font-semibold text-sm group-data-[collapsible=icon]:hidden">PrismOS</span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="Main navigation">
        <SidebarGroup>
          <SidebarGroupLabel>Portfolio</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {primaryItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;

                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton asChild isActive={isActive} tooltip={item.title} aria-label={item.title}>
                      <Link href={item.href}>
                        <Icon />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Inputs</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {secondaryItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;

                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton asChild isActive={isActive} tooltip={item.title} aria-label={item.title}>
                      <Link href={item.href} className="relative">
                        <Icon />
                        <span>{item.title}</span>
                        {item.showBadge ? (
                          <Badge className="ml-auto h-5 min-w-5 rounded-full px-1.5 text-xs">
                            {ideaCount}
                          </Badge>
                        ) : null}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        </nav>
      </SidebarContent>
      <SidebarFooter>
        <div className="px-2 pb-2 text-xs text-sidebar-foreground/70">
          PrismOS — Open-Source Innovation Platform
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
