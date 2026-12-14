'use client';

import { authClient } from '@/platform/auth/auth-client';
import { clearSharedPrismosData } from '@/platform/storage/client-storage';
import Link from 'next/link';
import { LogOut, Shield } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { Button } from '@/shared/ui/button';

export function UserMenu() {
  const { data: session } = authClient.useSession();

  if (!session?.user) return null;

  const { name, email, image } = session.user;
  const initialSource = name || email;
  const initial = initialSource ? initialSource.charAt(0).toUpperCase() : '?';
  // The button's name starts with the name it shows, so voice control can say it (D-17).
  const menuLabel = initialSource ? `${initialSource}, account menu` : 'Account menu';

  // The sidebar mounts this menu only when auth is on, so every sign-out clears the shared data. Sign-in
  // loads as a new page, so nothing of this user's portfolio stays in memory for Back to show (D-06).
  async function handleSignOut() {
    await authClient.signOut();
    clearSharedPrismosData();
    window.location.replace(new URL('/sign-in', window.location.origin));
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start gap-2 px-2 group-data-[collapsible=icon]:w-8 group-data-[collapsible=icon]:justify-center"
          aria-label={menuLabel}
        >
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={image}
              alt={name ?? email ?? 'User avatar'}
              className="h-6 w-6 rounded-full object-cover shrink-0"
            />
          ) : (
            // Its own text color: the sidebar's white text on bg-muted was 1.10:1 in light (D-18).
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-foreground text-xs font-semibold">
              {initial}
            </span>
          )}
          <span className="truncate text-sm group-data-[collapsible=icon]:hidden">
            {initialSource}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col gap-0.5">
            {name && <span className="text-sm font-medium truncate">{name}</span>}
            {email && (
              <span className="text-xs text-muted-foreground truncate">{email}</span>
            )}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {/* One name for the page in the menu, its heading and its title (D-24). */}
        <DropdownMenuItem asChild>
          <Link href="/auth/mfa-setup" className="flex items-center gap-2 cursor-pointer">
            <Shield className="h-4 w-4" />
            Security
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={handleSignOut}
          className="flex items-center gap-2 text-destructive focus:text-destructive cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
