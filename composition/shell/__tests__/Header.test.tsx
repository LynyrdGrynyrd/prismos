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
vi.mock('next-themes', () => ({ useTheme: () => ({ resolvedTheme: 'light', setTheme: vi.fn() }) }));
vi.mock('@/shared/ui/sidebar', () => ({ SidebarTrigger: () => <button type="button">Toggle sidebar</button> }));
vi.mock('@/composition/store', () => ({
  useStore: (selector: (s: typeof store) => unknown) => selector(store),
}));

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
    render(<Header />);

    expect(crumbs()).toBe('Home/Pipeline/Robo-Picker Automated Sortation/Financials');
    expect(screen.getByRole('link', { name: 'Robo-Picker Automated Sortation' })).toHaveAttribute(
      'href',
      '/pipeline/proj-robo-picker',
    );
    expect(screen.getByText('Financials')).toHaveAttribute('aria-current', 'page');
  });

  it('names the scoring page PRISM for a product project and SPARK for an AI-adoption project (S-11)', () => {
    nav.pathname = '/pipeline/proj-robo-picker/prism';
    const { unmount } = render(<Header />);
    expect(crumbs()).toBe('Home/Pipeline/Robo-Picker Automated Sortation/PRISM');
    unmount();

    nav.pathname = '/pipeline/proj-ai/prism';
    render(<Header />);
    expect(crumbs()).toBe('Home/Pipeline/AI Formulation Assistant/SPARK');
  });

  it('shows the framework name on a methodology page', () => {
    nav.pathname = '/methodology/prism';
    render(<Header />);

    expect(crumbs()).toBe('Home/Methodology/PRISM');
  });

  it.each(['Dashboard', 'Pipeline', 'Ideas', 'Portfolio', 'Strategy', 'Scenarios', 'Methodology', 'Settings'])(
    'labels the top-level page %s',
    (label) => {
      nav.pathname = `/${label.toLowerCase()}`;
      render(<Header />);

      expect(crumbs()).toBe(`Home/${label}`);
    },
  );

  it('says "Not found" when no project matches, never the id (U-13)', () => {
    nav.pathname = '/pipeline/proj-missing';
    render(<Header />);

    expect(crumbs()).toBe('Home/Pipeline/Not found');
  });

  it('does not link a "Not found" crumb back to the missing project (U-13)', () => {
    nav.pathname = '/pipeline/proj-missing/financials';
    render(<Header />);

    expect(crumbs()).toBe('Home/Pipeline/Not found/Financials');
    expect(screen.queryByRole('link', { name: 'Not found' })).toBeNull();
  });

  it('holds a placeholder for the project until the store has loaded, never the id (U-13)', () => {
    store.isHydrated = false;
    nav.pathname = '/pipeline/proj-robo-picker/financials';
    render(<Header />);

    expect(crumbs()).toBe('Home/Pipeline//Financials');
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(breadcrumb.querySelector('span.animate-pulse')).not.toBeNull();
    expect(breadcrumb.querySelector('div')).toBeNull(); // a div may not sit inside the crumb's span
  });

  it('does not link a segment that has no page', () => {
    nav.pathname = '/auth/mfa-setup';
    render(<Header />);

    expect(crumbs()).toBe('Home/Account/Two-factor setup');
    expect(screen.queryByRole('link', { name: 'Account' })).not.toBeInTheDocument();
  });
});
