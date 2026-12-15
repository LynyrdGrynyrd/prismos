import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import { SidebarProvider, SidebarTrigger } from '@/shared/ui/sidebar';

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

  it('offers the guided tour from every page, on the dashboard (A-06)', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    render(
      <SidebarProvider>
        <AppSidebar />
      </SidebarProvider>,
    );
    expect(screen.getByRole('link', { name: 'Take a Tour' })).toHaveAttribute('href', '/dashboard?tour');
  });

  it('opens the calculators from every page', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    render(
      <SidebarProvider>
        <AppSidebar />
      </SidebarProvider>,
    );
    expect(screen.getByRole('link', { name: 'Calculators' })).toHaveAttribute('href', '/calculators');
  });

  it('drops the brand link\'s side padding on the collapsed rail, so the tile fits (A-34)', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    render(
      <SidebarProvider defaultOpen={false}>
        <AppSidebar />
      </SidebarProvider>,
    );
    const brand = screen.getByRole('link', { name: 'PrismOS' });
    expect(brand.closest('[data-collapsible]')).toHaveAttribute('data-collapsible', 'icon');
    expect(brand).toHaveClass('px-2', 'group-data-[collapsible=icon]:px-0');
  });

  describe('on a phone, where the sidebar is a sheet', () => {
    const wide = window.innerWidth;
    beforeEach(() => {
      vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 375 });
    });
    afterEach(() => {
      vi.unstubAllGlobals();
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: wide });
    });

    async function openSheet() {
      const user = userEvent.setup();
      render(
        <SidebarProvider>
          <SidebarTrigger />
          <AppSidebar />
        </SidebarProvider>,
      );
      await user.click(screen.getByRole('button', { name: 'Toggle Sidebar' }));
      return { user, sheet: screen.getByRole('dialog') };
    }

    it('closes the sheet when a page is chosen (A-03)', async () => {
      const { user, sheet } = await openSheet();
      // jsdom cannot navigate; the click is what matters here.
      const strategy = within(sheet).getByRole('link', { name: 'Strategy' });
      strategy.addEventListener('click', (event) => event.preventDefault());
      await user.click(strategy);
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });

    it('closes the sheet on the first Escape: no hidden tooltip takes it (A-04)', async () => {
      const { user, sheet } = await openSheet();
      within(sheet).getByRole('link', { name: 'Dashboard' }).focus();
      await user.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });

    it('hands focus back to the trigger when the sheet closes (A-04)', async () => {
      const { user } = await openSheet();
      await user.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      await waitFor(() => expect(screen.getByRole('button', { name: 'Toggle Sidebar' })).toHaveFocus());
    });
  });
});
