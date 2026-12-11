import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import NotFound, { metadata } from '../not-found';

describe('NotFound', () => {
  it('names the page in a level-1 heading and its title, with a way to the dashboard (U-13)', async () => {
    const { container } = render(<NotFound />);
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Return to dashboard' })).toHaveAttribute('href', '/dashboard');
    expect(metadata.title).toBe('Not Found | PrismOS');
    expect(await axe(container)).toHaveNoViolations();
  });
});
