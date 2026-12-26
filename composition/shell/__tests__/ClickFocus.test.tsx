import type { ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/shared/ui/sidebar', () => ({
  SidebarProvider: ({ children }: { children: ReactNode }) => children,
  SidebarInset: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('../Header', () => ({ Header: () => null }));
vi.mock('../Sidebar', () => ({ AppSidebar: () => null }));
vi.mock('../OfflineSupport', () => ({ OfflineSupport: () => null }));
vi.mock('../RouteFocusManager', () => ({ RouteFocusManager: () => null }));
vi.mock('@/composition/data/ui/LoadErrorBanner', () => ({ LoadErrorBanner: () => null }));
vi.mock('@/composition/data/ui/StorageErrorBanner', () => ({ StorageErrorBanner: () => null }));
vi.mock('@/modules/onboarding/ui/GuidedTour', () => ({ GuidedTour: () => null }));

import { AppShell } from '../AppShell';

// fireEvent.click moves no focus, so here it clicks as Safari does.
describe('ClickFocus, in the app shell', () => {
  const show = (onClick?: () => void) =>
    render(
      <AppShell frameworkNames={{}}>
        <button type="button" onClick={onClick}>
          <span>Submit Idea</span>
        </button>
        <div role="menu" tabIndex={-1}>
          Open menu
        </div>
        <div role="dialog" tabIndex={-1} aria-label="Objective">
          <button type="button">Cancel</button>
        </div>
      </AppShell>,
    );

  it('focuses a clicked button before its own handler runs, so a dialog can hand focus back to it', () => {
    let opener: Element | null = null;
    show(() => (opener = document.activeElement));

    fireEvent.click(screen.getByText('Submit Idea'));

    expect(opener).toBe(screen.getByRole('button', { name: 'Submit Idea' }));
  });

  it('does so inside a dialog that holds the focus itself', () => {
    show();
    screen.getByRole('dialog').focus();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  it('takes no focus out of an open menu', () => {
    show();
    screen.getByRole('menu').focus();

    fireEvent.click(screen.getByRole('button', { name: 'Submit Idea' }));

    expect(screen.getByRole('menu')).toHaveFocus();
  });
});
