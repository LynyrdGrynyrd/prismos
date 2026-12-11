import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import GlobalError from '../global-error';

describe('GlobalError', () => {
  it('renders its own document with a Reload button that reloads the page', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = new Error('boom');

    render(<GlobalError error={error} />, { container: document });

    expect(document.documentElement).toHaveAttribute('lang', 'en');
    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument();
    // A GET form with no action reloads the current path, even without JavaScript.
    const reload = screen.getByRole('button', { name: 'Reload' });
    expect(reload).toHaveAttribute('type', 'submit');
    expect(reload.closest('form')).not.toHaveAttribute('action');
    expect(reload.closest('form')).not.toHaveAttribute('method');
    expect(consoleError).toHaveBeenCalledWith(error);
    expect(await axe(document.body)).toHaveNoViolations();
    consoleError.mockRestore();
  });
});
