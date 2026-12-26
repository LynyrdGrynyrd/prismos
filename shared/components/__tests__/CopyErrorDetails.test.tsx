import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const copyToClipboard = vi.hoisted(() => vi.fn());
vi.mock('@/shared/lib/clipboard', () => ({ copyToClipboard }));

import { CopyErrorDetails } from '../CopyErrorDetails';

describe('CopyErrorDetails', () => {
  beforeEach(() => copyToClipboard.mockReset());

  it('copies the version and the error, says so, and sends nothing', async () => {
    const fetched = vi.spyOn(globalThis, 'fetch');
    copyToClipboard.mockResolvedValue(true);
    render(<CopyErrorDetails error={new Error('boom')} />);
    await userEvent.click(screen.getByRole('button', { name: 'Copy details' }));
    expect(copyToClipboard.mock.calls[0]?.[0]).toMatch(/^PrismOS \d+\.\d+\.\d+\n[\s\S]*Error: boom/);
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
    expect(fetched).not.toHaveBeenCalled();
    fetched.mockRestore();
  });

  it('links to a new GitHub issue, filled in as it is followed', async () => {
    render(<CopyErrorDetails error={new Error('boom')} />);
    const link = screen.getByRole('link', { name: 'Report this problem' });
    expect(link).toHaveAttribute('href', 'https://github.com/LynyrdGrynyrd/prismos/issues/new');
    link.addEventListener('click', (event) => event.preventDefault());
    await userEvent.click(link);
    expect(new URL(link.getAttribute('href') ?? '').searchParams.get('body')).toContain('Error: Error: boom');
  });

  it('is filled in for a middle click too, which opens a tab without a click event', () => {
    render(<CopyErrorDetails error={new Error('boom')} />);
    const link = screen.getByRole('link', { name: 'Report this problem' });
    fireEvent.pointerDown(link, { button: 1 });
    expect(link.getAttribute('href')).toContain('body=');
  });

  it('shows the text to copy by hand when the browser refuses', async () => {
    copyToClipboard.mockResolvedValue(false);
    render(<CopyErrorDetails error={new Error('boom')} />);
    await userEvent.click(screen.getByRole('button', { name: 'Copy details' }));
    expect(await screen.findByText(/Error: boom/)).toBeInTheDocument();
  });
});
