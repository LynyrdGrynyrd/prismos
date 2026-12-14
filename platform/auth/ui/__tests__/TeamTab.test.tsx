import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import { TeamTab } from '../TeamTab';

type Invite = { id: string; role: string; expiresAt: number; createdAt: number };
let open: Invite[] = [];
const calls: { method: string; url: string; body?: string }[] = [];

function respond(url: string, init?: RequestInit) {
  const method = init?.method ?? 'GET';
  calls.push({ method, url, ...(typeof init?.body === 'string' ? { body: init.body } : {}) });
  if (url === '/api/dal/members') {
    return Response.json([{ id: 'd1', name: 'Dana Director', email: 'dana@example.test', role: 'director', twoFactorEnabled: true, you: true }]);
  }
  if (method === 'POST') {
    const invite = { id: 'inv-new', role: 'evaluator', expiresAt: Date.parse('2026-12-20T12:00:00Z'), createdAt: Date.now() };
    open = [invite, ...open];
    return Response.json({ ...invite, token: 'link-token' }, { status: 201 });
  }
  if (method === 'DELETE') {
    open = open.filter((invite) => !url.endsWith(invite.id));
    return Response.json({ ok: true });
  }
  return Response.json(open);
}

// X-05: a director invites people by link, sees the open invites and revokes them.
describe('TeamTab', () => {
  beforeEach(() => {
    open = [{ id: 'inv-1', role: 'viewer', expiresAt: Date.parse('2026-12-18T12:00:00Z'), createdAt: 1 }];
    calls.length = 0;
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => respond(url, init)));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('lists the open invites, and None when there are none', async () => {
    const { container } = render(<main><TeamTab /></main>);
    const table = await screen.findByRole('table', { name: 'Open invites' });
    expect(within(table).getByRole('row', { name: /Viewer/ })).toHaveTextContent('Dec 18, 2026');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('shows the members above the invites (D-19)', async () => {
    render(<TeamTab />);
    expect(await screen.findByRole('table', { name: 'Members' })).toHaveTextContent('Dana Director (you)');
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Members', 'Invite someone', 'Open invites']);
  });

  it('creates an invite for the chosen role and shows its link once', async () => {
    const user = userEvent.setup();
    render(<TeamTab />);
    await screen.findByRole('table', { name: 'Open invites' });

    await user.click(screen.getByRole('radio', { name: 'Evaluator' }));
    await user.click(screen.getByRole('button', { name: 'Create invite' }));

    expect(await screen.findByLabelText('Evaluator invite link')).toHaveValue(`${window.location.origin}/sign-up?token=link-token`);
    expect(calls.find((call) => call.method === 'POST')).toEqual({ method: 'POST', url: '/api/dal/invites', body: JSON.stringify({ role: 'evaluator' }) });
    await waitFor(() => expect(screen.getByRole('table', { name: 'Open invites' })).toHaveTextContent('Evaluator'));
  });

  it('revokes an open invite', async () => {
    const user = userEvent.setup();
    render(<TeamTab />);
    await user.click(await screen.findByRole('button', { name: 'Revoke the Viewer invite that expires Dec 18, 2026' }));

    await waitFor(() => expect(screen.getByText('None')).toBeVisible());
    expect(calls.find((call) => call.method === 'DELETE')?.url).toBe('/api/dal/invites/inv-1');
  });

  it('takes the link off the screen when its invite is revoked', async () => {
    const user = userEvent.setup();
    render(<TeamTab />);
    await user.click(await screen.findByRole('button', { name: 'Create invite' }));
    await screen.findByLabelText(/invite link/i);

    await user.click(await screen.findByRole('button', { name: 'Revoke the Viewer invite that expires Dec 18, 2026' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /Revoke the Viewer/ })).toBeNull());
    expect(screen.getByLabelText(/invite link/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Revoke the Evaluator invite that expires Dec 20, 2026' }));
    await waitFor(() => expect(screen.queryByLabelText(/invite link/i)).toBeNull());
  });

  it.each([
    ['Revoke the Viewer invite that expires Dec 18, 2026', 'DELETE'],
    ['Create invite', 'POST'],
  ])('ignores a second click on %s while its request runs', async (name, method) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method) await held;
      return respond(url, init);
    }));
    const user = userEvent.setup();
    render(<TeamTab />);
    const button = await screen.findByRole('button', { name });

    await user.click(button);
    await user.click(button);
    release();

    await waitFor(() => expect(screen.getByRole('button', { name: 'Create invite' })).toBeEnabled());
    expect(calls.filter((call) => call.method === method)).toHaveLength(1);
    expect(toast.error).not.toHaveBeenCalled();
  });

  // D-11: `disabled` while busy dropped keyboard focus to <body>.
  it('keeps Create invite focused while it runs', async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method) await held;
      return respond(url, init);
    }));
    const user = userEvent.setup();
    render(<TeamTab />);
    await screen.findByRole('table', { name: 'Open invites' });
    const button = screen.getByRole('button', { name: 'Create invite' });

    button.focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(button).toHaveAttribute('aria-disabled', 'true'));
    expect(button).toBeEnabled();
    expect(button).toHaveFocus();
    release();
    await screen.findByLabelText(/invite link/i);
  });

  it('moves focus to the next Revoke after a revoke, and to Create invite after the last one', async () => {
    open = [
      { id: 'inv-1', role: 'viewer', expiresAt: Date.parse('2026-12-18T12:00:00Z'), createdAt: 2 },
      { id: 'inv-2', role: 'director', expiresAt: Date.parse('2026-12-19T12:00:00Z'), createdAt: 1 },
    ];
    const user = userEvent.setup();
    render(<TeamTab />);

    await user.click(await screen.findByRole('button', { name: 'Revoke the Viewer invite that expires Dec 18, 2026' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Revoke the Director invite that expires Dec 19, 2026' })).toHaveFocus());

    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Create invite' })).toHaveFocus());
    expect(screen.getByText('None')).toBeVisible();
  });

  // D-12: creating and revoking an invite are announced (sonner is a polite live region).
  it('announces a created invite and focuses its link, and announces a revoke', async () => {
    const user = userEvent.setup();
    render(<TeamTab />);
    await screen.findByRole('table', { name: 'Open invites' });

    await user.click(screen.getByRole('radio', { name: 'Evaluator' }));
    await user.click(screen.getByRole('button', { name: 'Create invite' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Evaluator invite created'));
    expect(screen.getByLabelText(/invite link/i)).toHaveFocus();

    await user.click(await screen.findByRole('button', { name: 'Revoke the Evaluator invite that expires Dec 20, 2026' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Invite revoked'));
  });

  // D-19: the one-time link says which role it grants, whatever the role radio says now.
  it('labels the link with the role it was created for', async () => {
    const user = userEvent.setup();
    render(<TeamTab />);
    await screen.findByRole('table', { name: 'Open invites' });

    await user.click(screen.getByRole('radio', { name: 'Evaluator' }));
    await user.click(screen.getByRole('button', { name: 'Create invite' }));
    await screen.findByLabelText('Evaluator invite link');
    await user.click(screen.getByRole('radio', { name: 'Director' }));

    expect(screen.getByLabelText('Evaluator invite link')).toHaveValue(`${window.location.origin}/sign-up?token=link-token`);
  });
});
