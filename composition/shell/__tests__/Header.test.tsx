import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Header } from '../Header';

const nav = vi.hoisted(() => ({ pathname: '/' }));

vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }));
vi.mock('next-themes', () => ({ useTheme: () => ({ resolvedTheme: 'light', setTheme: vi.fn() }) }));
vi.mock('@/shared/ui/sidebar', () => ({ SidebarTrigger: () => <button type="button">Toggle sidebar</button> }));
vi.mock('@/composition/store', () => {
  const state = { prismProjects: [{ id: 'proj-robo-picker', name: 'Robo-Picker Automated Sortation' }] };
  return { useStore: (selector: (s: typeof state) => unknown) => selector(state) };
});

function crumbs() {
  return screen.getByRole('navigation', { name: 'Breadcrumb' }).textContent;
}

describe('Header breadcrumbs', () => {
  beforeEach(() => {
    nav.pathname = '/';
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

  it('shows the framework name on a methodology page', () => {
    nav.pathname = '/methodology/prism';
    render(<Header />);

    expect(crumbs()).toBe('Home/Methodology/PRISM');
  });

  it('labels every top-level page', () => {
    nav.pathname = '/ideas';
    render(<Header />);

    expect(crumbs()).toBe('Home/Ideas');
  });

  it('falls back to the id when no project matches', () => {
    nav.pathname = '/pipeline/proj-missing';
    render(<Header />);

    expect(crumbs()).toBe('Home/Pipeline/proj-missing');
  });

  it('does not link a segment that has no page', () => {
    nav.pathname = '/auth/mfa-setup';
    render(<Header />);

    expect(crumbs()).toBe('Home/Account/Two-factor setup');
    expect(screen.queryByRole('link', { name: 'Account' })).not.toBeInTheDocument();
  });
});
