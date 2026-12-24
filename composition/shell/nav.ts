import {
  BookOpen,
  BookOpenCheck,
  Calculator,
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
      { title: 'Scenarios', href: '/scenarios', icon: FlaskConical },
      { title: 'Strategy', href: '/strategy', icon: Target },
      { title: 'Ideas', href: '/ideas', icon: Lightbulb },
    ],
  },
  {
    label: 'Reference',
    items: [
      { title: 'Case Study', href: '/case-study', icon: BookOpenCheck },
      { title: 'Methodology', href: '/methodology', icon: BookOpen },
      { title: 'Calculators', href: '/calculators', icon: Calculator },
    ],
  },
  { items: [{ title: 'Settings', href: '/settings', icon: Settings }] },
];

const ITEMS = NAV_GROUPS.flatMap((group) => group.items);

/** A screen's name by its path. */
export const SCREEN_TITLES: Readonly<Record<string, string>> = Object.fromEntries(ITEMS.map(({ href, title }) => [href, title]));

/** The screen the sidebar marks: the one whose path is the longest start of this one. */
export function activeHref(pathname: string): string | undefined {
  return ITEMS.map(({ href }) => href)
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];
}
