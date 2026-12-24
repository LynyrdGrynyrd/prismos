import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Header } from '../Header';

const nav = vi.hoisted(() => ({ pathname: '/' }));
const store = vi.hoisted(() => ({
  isHydrated: true,
  prismProjects: [
    { id: 'proj-robo-picker', name: 'Robo-Picker Automated Sortation', trackType: 'commercial' },
    { id: 'proj-ai', name: 'AI Formulation Assistant', trackType: 'ai-adoption' },
  ],
}));

vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }));
const theme = vi.hoisted(() => ({ resolvedTheme: 'light' }));
const sidebar = vi.hoisted(() => ({ isMobile: false, open: true, openMobile: false }));
vi.mock('next-themes', () => ({ useTheme: () => ({ resolvedTheme: theme.resolvedTheme, setTheme: vi.fn() }) }));
vi.mock('@/shared/ui/sidebar', () => ({
  SidebarTrigger: (props: { 'aria-expanded'?: boolean; className?: string }) => (
    <button type="button" {...props}>
      Toggle sidebar
    </button>
  ),
  useSidebar: () => sidebar,
}));
vi.mock('@/composition/store', () => ({
  useStore: (selector: (s: typeof store) => unknown) => selector(store),
}));

const frameworkNames = { prism: 'PRISM', 'ecv-gate-specific': 'ECV Gate-Specific' };

function crumbs() {
  return screen.getByRole('navigation', { name: 'Breadcrumb' }).textContent;
}

describe('Header breadcrumbs', () => {
  beforeEach(() => {
    nav.pathname = '/';
    store.isHydrated = true;
  });

  it('shows the project name, not its id', () => {
    nav.pathname = '/pipeline/proj-robo-picker/financials';
    render(<Header frameworkNames={frameworkNames} />);

    expect(crumbs()).toBe('Dashboard/Pipeline/Robo-Picker Automated Sortation/Financials');
    expect(screen.getByRole('link', { name: 'Robo-Picker Automated Sortation' })).toHaveAttribute(
      'href',
      '/pipeline/proj-robo-picker',
    );
    expect(screen.getByText('Financials')).toHaveAttribute('aria-current', 'page');
  });

  // B-32: a 290-character name wrapped to three lines and ran out of the 56px header.
  it('keeps a long project name to one truncated line, with the whole name in its title', () => {
    const long = 'Long '.repeat(58).trim();
    store.prismProjects.push({ id: 'proj-long', name: long, trackType: 'commercial' });
    nav.pathname = '/pipeline/proj-long';
    render(<Header frameworkNames={frameworkNames} />);

    const crumb = screen.getByText(long);
    expect(crumb).toHaveClass('truncate');
    expect(crumb).toHaveAttribute('title', long);
    store.prismProjects.pop();
  });

  it('names the scoring page PRISM for a product project and SPARK for an AI-adoption project (S-11)', () => {
    nav.pathname = '/pipeline/proj-robo-picker/prism';
    const { unmount } = render(<Header frameworkNames={frameworkNames} />);
    expect(crumbs()).toBe('Dashboard/Pipeline/Robo-Picker Automated Sortation/PRISM');
    unmount();

    nav.pathname = '/pipeline/proj-ai/prism';
    render(<Header frameworkNames={frameworkNames} />);
    expect(crumbs()).toBe('Dashboard/Pipeline/AI Formulation Assistant/SPARK');
  });

  it('shows the framework name on a methodology page', () => {
    nav.pathname = '/methodology/prism';
    render(<Header frameworkNames={frameworkNames} />);

    expect(crumbs()).toBe('Dashboard/Methodology/PRISM');
  });

  it('shows the framework name on a calculator page', () => {
    nav.pathname = '/calculators/ecv-gate-specific';
    render(<Header frameworkNames={frameworkNames} />);

    expect(crumbs()).toBe('Dashboard/Calculators/ECV Gate-Specific');
  });

  it('starts at the Dashboard, which has no crumb above it', () => {
    nav.pathname = '/dashboard';
    render(<Header frameworkNames={frameworkNames} />);

    expect(crumbs()).toBe('Dashboard');
    expect(screen.getByText('Dashboard')).toHaveAttribute('aria-current', 'page');
  });

  it('names the pages under a screen as the sidebar and their titles do', () => {
    nav.pathname = '/portfolio/review';
    const { unmount } = render(<Header frameworkNames={frameworkNames} />);
    expect(crumbs()).toBe('Dashboard/Portfolio/Portfolio Review');
    unmount();

    nav.pathname = '/pipeline/proj-robo-picker/one-pager';
    render(<Header frameworkNames={frameworkNames} />);
    expect(crumbs()).toBe('Dashboard/Pipeline/Robo-Picker Automated Sortation/One-pager');
  });

  it.each(['Pipeline', 'Ideas', 'Portfolio', 'Strategy', 'Scenarios', 'Calculators', 'Methodology', 'Settings'])(
    'labels the top-level page %s',
    (label) => {
      nav.pathname = `/${label.toLowerCase()}`;
      render(<Header frameworkNames={frameworkNames} />);

      expect(crumbs()).toBe(`Dashboard/${label}`);
    },
  );

  it('says "Not found" when no project matches, never the id (U-13)', () => {
    nav.pathname = '/pipeline/proj-missing';
    render(<Header frameworkNames={frameworkNames} />);

    expect(crumbs()).toBe('Dashboard/Pipeline/Not found');
  });

  it('does not link a "Not found" crumb back to the missing project (U-13)', () => {
    nav.pathname = '/pipeline/proj-missing/financials';
    render(<Header frameworkNames={frameworkNames} />);

    expect(crumbs()).toBe('Dashboard/Pipeline/Not found/Financials');
    expect(screen.queryByRole('link', { name: 'Not found' })).toBeNull();
  });

  it('holds a placeholder for the project until the store has loaded, never the id (U-13)', () => {
    store.isHydrated = false;
    nav.pathname = '/pipeline/proj-robo-picker/financials';
    render(<Header frameworkNames={frameworkNames} />);

    expect(crumbs()).toBe('Dashboard/Pipeline//Financials');
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(breadcrumb.querySelector('span.animate-pulse')).not.toBeNull();
    expect(breadcrumb.querySelector('div')).toBeNull(); // a div may not sit inside the crumb's span
  });

  it('does not link a segment that has no page', () => {
    nav.pathname = '/auth/mfa-setup';
    render(<Header frameworkNames={frameworkNames} />);

    expect(crumbs()).toBe('Dashboard/Account/Security');
    expect(screen.queryByRole('link', { name: 'Account' })).not.toBeInTheDocument();
  });
});

describe('Header toggles', () => {
  it('says whether dark mode is on (A-21)', () => {
    theme.resolvedTheme = 'dark';
    const { unmount } = render(<Header frameworkNames={frameworkNames} />);
    expect(screen.getByRole('button', { name: 'Toggle dark mode' })).toHaveAttribute('aria-pressed', 'true');
    unmount();

    theme.resolvedTheme = 'light';
    render(<Header frameworkNames={frameworkNames} />);
    expect(screen.getByRole('button', { name: 'Toggle dark mode' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('says whether the sidebar is open, as a rail on a wide screen and as a sheet on a phone (A-21)', () => {
    Object.assign(sidebar, { isMobile: false, open: true, openMobile: false });
    const { unmount } = render(<Header frameworkNames={frameworkNames} />);
    expect(screen.getByRole('button', { name: 'Toggle sidebar' })).toHaveAttribute('aria-expanded', 'true');
    unmount();

    Object.assign(sidebar, { isMobile: true, open: true, openMobile: false });
    render(<Header frameworkNames={frameworkNames} />);
    expect(screen.getByRole('button', { name: 'Toggle sidebar' })).toHaveAttribute('aria-expanded', 'false');
    Object.assign(sidebar, { isMobile: false, open: true, openMobile: false });
  });

  it('grows the 28px sidebar trigger to a 44px hit area without changing its look (A-35)', () => {
    render(<Header frameworkNames={frameworkNames} />);
    // 28px plus 8px on each side.
    expect(screen.getByRole('button', { name: 'Toggle sidebar' })).toHaveClass('relative', 'after:absolute', 'after:-inset-2');
  });
});
