import {
  BookOpen,
  BookOpenCheck,
  CalendarRange,
  Calculator,
  FileInput,
  FlaskConical,
  FolderKanban,
  LayoutDashboard,
  Lightbulb,
  PieChart,
  Presentation,
  Settings,
  Target,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  /** The screen's one name: its sidebar link, its breadcrumb, its h1 and its browser tab. */
  title: string;
  href: string;
  icon: LucideIcon;
  keywords?: string;
}

/** The screens in the order of the job: run the gates, plan the portfolio, look something up. */
export const NAV_GROUPS: readonly { label?: string; items: readonly NavItem[] }[] = [
  {
    label: 'Gates',
    items: [
      { title: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
      { title: 'Pipeline', href: '/pipeline', icon: FolderKanban },
      { title: 'Portfolio Review', href: '/portfolio/review', icon: Presentation },
    ],
  },
  {
    label: 'Planning',
    items: [
      { title: 'Portfolio', href: '/portfolio', icon: PieChart },
      { title: 'Capacity', href: '/capacity', icon: CalendarRange, keywords: 'staffing resources people' },
      { title: 'Scenarios', href: '/scenarios', icon: FlaskConical },
      { title: 'Strategy', href: '/strategy', icon: Target },
      { title: 'Ideas', href: '/ideas', icon: Lightbulb },
    ],
  },
  {
    label: 'Reference',
    items: [
      { title: 'Methodology', href: '/methodology', icon: BookOpen },
    ],
  },
];

/** Settings lives in the sidebar footer, apart from the main workflow list. */
export const SETTINGS_NAV: NavItem = { title: 'Settings', href: '/settings', icon: Settings };

/** Screens reached from Methodology, Settings or Quick Find rather than the top-level sidebar. */
export const EXTRA_SCREENS: readonly NavItem[] = [
  { title: 'Case Study', href: '/case-study', icon: BookOpenCheck },
  { title: 'Calculators', href: '/calculators', icon: Calculator },
  { title: 'Migration', href: '/migration', icon: FileInput, keywords: 'import sources' },
];

const SIDEBAR_ITEMS: readonly NavItem[] = [...NAV_GROUPS.flatMap((group) => group.items), SETTINGS_NAV];

/** Every top-level app screen for breadcrumbs and Quick Find. */
export const ALL_SCREENS: readonly NavItem[] = [...SIDEBAR_ITEMS, ...EXTRA_SCREENS];

/** A screen's name by its path. */
export const SCREEN_TITLES: Readonly<Record<string, string>> = Object.fromEntries(ALL_SCREENS.map(({ href, title }) => [href, title]));

/** The screen the sidebar marks: the one whose path is the longest start of this one. */
export function activeHref(pathname: string): string | undefined {
  return SIDEBAR_ITEMS.map(({ href }) => href)
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];
}
