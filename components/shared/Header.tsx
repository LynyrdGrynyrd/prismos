'use client';

import { UserButton } from '@clerk/nextjs';
import { Moon, Search, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SidebarTrigger } from '@/components/ui/sidebar';

export function Header() {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur">
      <SidebarTrigger />
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <h1 className="text-lg font-semibold tracking-tight">PrismOS</h1>
      </div>
      <div className="hidden w-full max-w-sm items-center gap-2 md:flex">
        <Search className="size-4 text-muted-foreground" />
        <Input placeholder="Search coming soon" readOnly />
      </div>
      <Button
        variant="outline"
        size="icon"
        onClick={() => setTheme(isDark ? 'light' : 'dark')}
        aria-label="Toggle theme"
      >
        {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
      </Button>
      <UserButton />
    </header>
  );
}
