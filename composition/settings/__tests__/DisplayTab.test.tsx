import { render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-themes', () => ({
  useTheme: () => ({ theme: 'light', resolvedTheme: 'light', setTheme: vi.fn() }),
}));

import { DisplayTab } from '../DisplayTab';

describe('DisplayTab (U-23)', () => {
  it('offers the theme buttons with no preview card explaining them', () => {
    render(<DisplayTab />);
    expect(screen.getByRole('button', { name: 'Dark' })).toBeInTheDocument();
    expect(screen.queryByText(/This card reflects the current theme/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Theme preview')).not.toBeInTheDocument();
  });

  it('exposes the theme in use as pressed, in a group named Theme (C-14)', () => {
    render(<DisplayTab />);
    const group = screen.getByRole('group', { name: 'Theme' });
    expect(within(group).getByRole('button', { name: 'Light' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(group).getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('passes vitest-axe WCAG AA audit', async () => {
    const { container } = render(<DisplayTab />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
