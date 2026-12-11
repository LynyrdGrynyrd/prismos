import { render, screen } from '@testing-library/react';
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

  it('passes vitest-axe WCAG AA audit', async () => {
    const { container } = render(<DisplayTab />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
