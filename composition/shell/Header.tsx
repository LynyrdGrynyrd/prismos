'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { Button } from '@/shared/ui/button';
import { SidebarTrigger, useSidebar } from '@/shared/ui/sidebar';
import { Separator } from '@/shared/ui/separator';
import { useStore } from '@/composition/store';
import { isProductProject } from '@/modules/projects/model';
import { SCREEN_TITLES } from './nav';

/** Names for the pages under a screen; the screens themselves are named in nav.ts. */
const PAGE_LABELS: Record<string, string> = {
  prism: 'PRISM',
  financials: 'Financials',
  'one-pager': 'One-pager',
  auth: 'Account',
  'mfa-setup': 'Security',
};

/** Segments that have no page of their own, so their crumb is not a link. */
const NOT_PAGES = new Set(['auth']);

function Breadcrumbs({ frameworkNames }: { frameworkNames: Readonly<Record<string, string>> }) {
  const pathname = usePathname();
  const segments = pathname.split('/').filter(Boolean);
  const isHydrated = useStore((s) => s.isHydrated);
  const projectName = useStore((s) =>
    segments[0] === 'pipeline' && segments[1]
      ? s.prismProjects.find((p) => p.id === segments[1])?.name
      : undefined,
  );
  // An AI-adoption project's scoring page is SPARK (S-11), as its sub-navigation says.
  const scoredBySpark = useStore((s) =>
    segments[0] === 'pipeline' && segments[2] === 'prism'
      ? s.prismProjects.some((p) => p.id === segments[1] && !isProductProject(p))
      : false,
  );
  const frameworkName =
    (segments[0] === 'methodology' || segments[0] === 'calculators') && segments[1]
      ? frameworkNames[segments[1]]
      : undefined;

  if (segments.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
      {segments[0] !== 'dashboard' && (
        <Link href="/dashboard" className="hover:text-foreground transition-colors">
          Dashboard
        </Link>
      )}
      {segments.map((segment, index) => {
        const href = '/' + segments.slice(0, index + 1).join('/');
        const isProject = segments[0] === 'pipeline' && index === 1;
        // The second segment of a project or framework route is an id: show its name, never the id.
        let label: string;
        if (isProject) label = projectName ?? 'Not found';
        else if (segment === 'prism' && scoredBySpark) label = 'SPARK';
        else label = (index === 1 ? frameworkName : undefined) ?? SCREEN_TITLES[href] ?? PAGE_LABELS[segment] ?? segment;

        const isLast = index === segments.length - 1;
        // A project name has no length limit: one truncated line, the whole name on hover (B-32).
        const fit = isProject ? { className: 'block min-w-0 max-w-72 truncate', title: label } : { className: '' };

        let crumb: ReactNode;
        if (isProject && !isHydrated) {
          crumb = <span className="inline-block h-4 w-24 animate-pulse rounded-md bg-muted" aria-hidden="true" />;
        } else if (isLast) {
          crumb = (
            <span className={`text-foreground font-medium ${fit.className}`} aria-current="page" title={fit.title}>
              {label}
            </span>
          );
        } else if (NOT_PAGES.has(segment) || (isProject && projectName === undefined)) {
          crumb = <span>{label}</span>;
        } else {
          crumb = (
            <Link href={href} className={`hover:text-foreground transition-colors ${fit.className}`} title={fit.title}>
              {label}
            </Link>
          );
        }

        return (
          <span key={href} className={`flex items-center gap-1.5 ${isProject ? 'min-w-0' : 'shrink-0'}`}>
            {(index > 0 || segments[0] !== 'dashboard') && <span className="text-muted-foreground/50">/</span>}
            {crumb}
          </span>
        );
      })}
    </nav>
  );
}

const subscribeToNothing = () => () => {};

/** `frameworkNames` comes from the server layout, so the methodology texts stay out of every page's JavaScript. */
export function Header({ frameworkNames }: { frameworkNames: Readonly<Record<string, string>> }) {
  // The server can't know the theme, so the toggle renders the same markup either way and
  // CSS picks the icon. Reading the theme during render broke hydration in dark mode, so the
  // pressed state joins only once hydrated: false on the server, true after (A-21).
  const { resolvedTheme, setTheme } = useTheme();
  const hydrated = useSyncExternalStore(subscribeToNothing, () => true, () => false);
  const { isMobile, open, openMobile } = useSidebar();

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur-sm supports-backdrop-filter:bg-background/60">
      {/* The 28px icon keeps its look; an invisible ::after grows the hit area to 44px (U-09, A-35). */}
      <SidebarTrigger
        aria-expanded={isMobile ? openMobile : open}
        className="relative after:absolute after:-inset-2 after:content-['']"
      />
      <Separator orientation="vertical" className="mr-1 h-4" />
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="text-lg font-semibold tracking-tight text-primary md:hidden">
          PrismOS
        </span>
        <div className="hidden min-w-0 md:block">
          <Breadcrumbs frameworkNames={frameworkNames} />
        </div>
      </div>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
        aria-label="Toggle dark mode"
        aria-pressed={hydrated ? resolvedTheme === 'dark' : undefined}
      >
        <Sun className="hidden size-4 dark:block" />
        <Moon className="size-4 dark:hidden" />
      </Button>
    </header>
  );
}
