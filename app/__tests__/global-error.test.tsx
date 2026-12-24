import { fireEvent, render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import GlobalError from '../global-error';

describe('GlobalError', () => {
  it('renders its own document with a Reload button that reloads the page', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = new Error('boom');

    render(<GlobalError error={error} />, { container: document });

    expect(document.documentElement).toHaveAttribute('lang', 'en');
    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument();
    // Without JavaScript, a GET form with no action reloads the current path.
    const reload = screen.getByRole('button', { name: 'Reload' });
    expect(reload).toHaveAttribute('type', 'submit');
    expect(reload.closest('form')).not.toHaveAttribute('action');
    expect(reload.closest('form')).not.toHaveAttribute('method');
    // With it, the click takes over (location.reload keeps the query string), so the form never submits.
    expect(fireEvent.click(reload)).toBe(false);
    expect(consoleError).toHaveBeenCalledWith(error);
    // The version and commit to report, on the one screen with no app around it.
    expect(screen.getByRole('button', { name: 'Copy details' })).toBeInTheDocument();
    expect(await axe(document.body)).toHaveNoViolations();
    consoleError.mockRestore();
  });
});
