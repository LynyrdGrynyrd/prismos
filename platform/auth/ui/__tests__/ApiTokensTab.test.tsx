import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import { ApiTokensTab } from '../ApiTokensTab';

type Token = { id: string; name: string; mayWrite: boolean; expiresAt: number; lastUsedAt: number | null };
let tokens: Token[] = [];
let posts: unknown[] = [];

describe('Settings › API', () => {
  beforeEach(() => {
    tokens = [{ id: 't1', name: 'Reports', mayWrite: false, expiresAt: Date.parse('2027-03-01T12:00:00Z'), lastUsedAt: null }];
    posts = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (init?.method === 'POST') {
          const body = JSON.parse(String(init.body)) as { mayWrite: boolean };
          posts.push(body);
          const token = { id: 't2', name: 'Claude', mayWrite: body.mayWrite, expiresAt: Date.parse('2027-01-24T12:00:00Z'), lastUsedAt: null };
          tokens = [...tokens, token];
          return Response.json({ ...token, token: 'pippin_secret' }, { status: 201 });
        }
        if (init?.method === 'DELETE') {
          tokens = tokens.filter(({ id }) => !url.endsWith(id));
          return Response.json({ ok: true });
        }
        return Response.json(tokens);
      }),
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('creates a token, shows it, and drops it from view when revoked', async () => {
    const user = userEvent.setup();
    const { container } = render(<main><ApiTokensTab /></main>);
    expect(await screen.findByRole('row', { name: /Reports/ })).toHaveTextContent('ReportsReadMar 1, 2027—');
    await user.type(screen.getByLabelText('Name'), 'Claude');
    await user.click(screen.getByRole('radio', { name: '30 days' }));
    await user.click(screen.getByRole('button', { name: 'Create token' }));
    const shown = await screen.findByLabelText(/^Token for Claude/);
    expect(shown).toHaveValue('pippin_secret');
    expect(shown).toHaveFocus();
    expect(posts).toEqual([{ name: 'Claude', days: 30, mayWrite: false }]);
    expect(await axe(container)).toHaveNoViolations();

    await user.click(within(await screen.findByRole('row', { name: /Claude/ })).getByRole('button', { name: 'Revoke Claude' }));
    await waitFor(() => expect(screen.queryByLabelText(/^Token for Claude/)).toBeNull());
    expect(screen.getByRole('button', { name: 'Revoke Reports' })).toHaveFocus();
  });

  // At 375px, scrolled to Revoke, nothing said which token it was.
  it('keeps the name in view while the table scrolls sideways', async () => {
    render(<ApiTokensTab />);
    const names = [await screen.findByRole('columnheader', { name: 'Name' }), screen.getByRole('cell', { name: 'Reports' })];
    for (const cell of names) expect(cell).toHaveClass('@[15rem]:sticky', 'left-0', 'bg-background');
    expect(screen.getByRole('table', { name: 'Your tokens' }).parentElement).toHaveClass('@container', 'scroll-pl-28');
  });

  it('makes a token that writes only when asked, one at a time', async () => {
    const user = userEvent.setup();
    const { container } = render(<main><ApiTokensTab /></main>);
    expect(screen.getByRole('radio', { name: 'Read' })).toBeChecked();
    await user.type(screen.getByLabelText('Name'), 'Claude');
    await user.click(screen.getByRole('radio', { name: 'Read and change' }));
    await user.click(screen.getByRole('button', { name: 'Create token' }));
    expect(await screen.findByRole('row', { name: /^Claude/ })).toHaveTextContent('ClaudeRead and changeJan 24, 2027');
    expect(posts).toEqual([{ name: 'Claude', days: 90, mayWrite: true }]);
    expect(screen.getByRole('radio', { name: 'Read' })).toBeChecked();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('makes one token of a double-click, and asks for nothing more', async () => {
    const user = userEvent.setup();
    render(<ApiTokensTab />);
    await user.type(screen.getByLabelText('Name'), 'Claude');
    await user.dblClick(screen.getByRole('button', { name: 'Create token' }));
    expect(await screen.findByLabelText(/^Token for Claude/)).toBeInTheDocument();
    expect(posts).toHaveLength(1);
    expect(screen.queryByText('Enter a name')).toBeNull();
  });

  it('asks for a name before it asks the server', async () => {
    render(<ApiTokensTab />);
    await userEvent.click(await screen.findByRole('button', { name: 'Create token' }));
    expect(screen.getByText('Enter a name')).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveFocus();
    expect(posts).toEqual([]);
  });
});
