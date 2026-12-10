import { render, screen } from '@testing-library/react';
import { describe, expect, it, onTestFinished, vi } from 'vitest';

import { SidebarProvider } from '@/shared/ui/sidebar';

import { AppSidebar } from '../Sidebar';

vi.mock('next/navigation', () => ({ usePathname: () => '/dashboard', useRouter: () => ({ push: vi.fn() }) }));
// The auth client runs createAuthClient with its plugins at import; with auth off it must not load.
vi.mock('@/platform/auth/auth-client', () => {
  throw new Error('the auth client was loaded');
});

describe('AppSidebar', () => {
  it('renders with auth off without loading the auth client', () => {
    // jsdom has no matchMedia; the sidebar asks it whether the screen is narrow.
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    render(
      <SidebarProvider>
        <AppSidebar />
      </SidebarProvider>,
    );

    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard');
  });
});
