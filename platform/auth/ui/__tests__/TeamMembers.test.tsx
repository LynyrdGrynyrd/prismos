import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import { TeamMembers } from '../TeamMembers';

type Member = { id: string; name: string; email: string; role: string; twoFactorEnabled: boolean; you: boolean };
let members: Member[] = [];
let links = 0;
const calls: { method: string; url: string; body?: string }[] = [];

function respond(url: string, init?: RequestInit) {
  const method = init?.method ?? 'GET';
  calls.push({ method, url, ...(typeof init?.body === 'string' ? { body: init.body } : {}) });
  const id = url.split('/').at(-1);
  if (url.endsWith('/password-link')) return Response.json({ token: `token-${(links += 1)}`, expiresAt: Date.now() }, { status: 201 });
  if (url.endsWith('/two-factor')) {
    members = members.map((member) => (url.includes(`/${member.id}/`) ? { ...member, twoFactorEnabled: false } : member));
    return Response.json({ ok: true });
  }
  if (method === 'PATCH') {
    const { role } = JSON.parse(String(init?.body)) as { role: string };
    members = members.map((member) => (member.id === id ? { ...member, role } : member));
    return Response.json({ ok: true });
  }
  if (method === 'DELETE') {
    members = members.filter((member) => member.id !== id);
    return Response.json({ ok: true });
  }
  return Response.json(members);
}

// A director sees who has joined, changes a member's role and removes a member, never themselves.
describe('TeamMembers', () => {
  beforeAll(() => {
    // Radix Select calls these, and jsdom lacks them.
    Element.prototype.hasPointerCapture = () => false;
    Element.prototype.releasePointerCapture = () => undefined;
    Element.prototype.scrollIntoView = () => undefined;
  });
  beforeEach(() => {
    members = [
      { id: 'd1', name: 'Dana Director', email: 'dana@example.test', role: 'director', twoFactorEnabled: true, you: true },
      { id: 'e1', name: 'Eve Evaluator', email: 'eve@example.test', role: 'evaluator', twoFactorEnabled: false, you: false },
      { id: 'v1', name: 'Vic Viewer', email: 'vic@example.test', role: 'viewer', twoFactorEnabled: false, you: false },
    ];
    calls.length = 0;
    links = 0;
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => respond(url, init)));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  // At 375px, scrolled to Password Link and Remove, nothing said whose they were.
  it('keeps the name in view while the table scrolls sideways', async () => {
    render(<TeamMembers />);
    const names = [await screen.findByRole('columnheader', { name: 'Name' }), screen.getByRole('cell', { name: 'Eve Evaluator' })];
    for (const cell of names) expect(cell).toHaveClass('@[15rem]:sticky', 'left-0', 'bg-background');
    // Tabbing back to a control scrolls it out from under the name.
    expect(screen.getByRole('region', { name: 'Members table' })).toHaveClass('@container', 'scroll-pl-32');
  });

  it('lists every member with role and two-factor, and offers no change to your own account', async () => {
    const { container } = render(<main><TeamMembers /></main>);
    const table = await screen.findByRole('table', { name: 'Members' });
    const you = within(table).getByRole('row', { name: /Dana Director \(you\)/ });
    expect(you).toHaveTextContent('Director');
    expect(you).toHaveTextContent('On');
    expect(within(you).queryByRole('button')).toBeNull();
    expect(within(you).queryByRole('combobox')).toBeNull();
    expect(within(table).getByRole('combobox', { name: 'Role for Eve Evaluator' })).toHaveTextContent('Evaluator');
    expect(within(table).getByRole('row', { name: /Eve Evaluator/ })).toHaveTextContent('Off');
    expect(await axe(container)).toHaveNoViolations();
  });

  it("changes another member's role", async () => {
    const user = userEvent.setup();
    render(<TeamMembers />);
    await user.click(await screen.findByRole('combobox', { name: 'Role for Eve Evaluator' }));
    await user.click(screen.getByRole('option', { name: 'Viewer' }));

    await waitFor(() => expect(calls).toContainEqual({ method: 'PATCH', url: '/api/dal/members/e1', body: '{"role":"viewer"}' }));
    expect(toast.success).toHaveBeenCalledWith('Eve Evaluator is now Viewer');
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Role for Eve Evaluator' })).toHaveTextContent('Viewer'));
  });

  it('removes a member after asking, and keeps focus in the list', async () => {
    const user = userEvent.setup();
    render(<TeamMembers />);
    await user.click(await screen.findByRole('button', { name: 'Remove Eve Evaluator' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Remove Eve Evaluator?' });
    await user.click(within(dialog).getByRole('button', { name: 'Remove member' }));

    await waitFor(() => expect(screen.queryByRole('row', { name: /Eve Evaluator/ })).toBeNull());
    expect(calls).toContainEqual({ method: 'DELETE', url: '/api/dal/members/e1' });
    expect(toast.success).toHaveBeenCalledWith('Eve Evaluator removed');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Remove Vic Viewer' })).toHaveFocus());
  });

  const refuse = (path: string) =>
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => (url.endsWith(path) ? Response.json({ error: 'x' }, { status: 403 }) : respond(url, init))));

  it("makes a password link for a member, shown until the next one, and takes it off the screen with the member", async () => {
    const user = userEvent.setup();
    const { container } = render(<main><TeamMembers /></main>);
    await user.click(await screen.findByRole('button', { name: 'Password Link for Eve Evaluator' }));

    const field = await screen.findByLabelText('Password link for Eve Evaluator, works once within 24 hours');
    expect(field).toHaveValue(`${window.location.origin}/reset-password?token=token-1`);
    expect(field).toHaveFocus();
    expect(calls).toContainEqual({ method: 'POST', url: '/api/dal/members/e1/password-link' });
    expect(toast.success).toHaveBeenCalledWith('Password link for Eve Evaluator created');
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole('button', { name: 'Copy' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Password link copied'));

    await user.click(screen.getByRole('button', { name: 'Password Link for Vic Viewer' }));
    expect(await screen.findByLabelText(/^Password link for Vic Viewer/)).toHaveValue(`${window.location.origin}/reset-password?token=token-2`);
    expect(screen.queryByLabelText(/^Password link for Eve/)).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Remove Vic Viewer' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove member' }));
    await waitFor(() => expect(screen.queryByLabelText(/^Password link for/)).toBeNull());
  });

  it('says so when a password link is refused', async () => {
    refuse('/password-link');
    const user = userEvent.setup();
    render(<TeamMembers />);
    await user.click(await screen.findByRole('button', { name: 'Password Link for Eve Evaluator' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Could not make a password link for Eve Evaluator.'));
    expect(screen.queryByLabelText(/^Password link for/)).toBeNull();
  });

  it('says so when the server does not answer', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/password-link')) throw new TypeError('Failed to fetch');
      return respond(url, init);
    }));
    const user = userEvent.setup();
    render(<TeamMembers />);
    const button = await screen.findByRole('button', { name: 'Password Link for Eve Evaluator' });
    await user.click(button);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('The server did not answer. Reload the page to see whether it worked.'));
    expect(button).not.toHaveAttribute('aria-disabled', 'true');
  });

  it("turns off a member's two-factor after asking, offers it only where it is on, and keeps focus on the row", async () => {
    members = members.map((member) => (member.id === 'e1' ? { ...member, twoFactorEnabled: true } : member));
    const user = userEvent.setup();
    render(<TeamMembers />);
    const off = await screen.findByRole('button', { name: 'Turn Off two-factor for Eve Evaluator' });
    // Your own goes through the Security page, which asks for the password.
    expect(screen.getAllByRole('button', { name: /^Turn Off/ })).toEqual([off]);

    await user.click(off);
    const dialog = await screen.findByRole('alertdialog', { name: 'Turn off two-factor for Eve Evaluator?' });
    expect(await axe(dialog)).toHaveNoViolations();
    expect(calls.some(({ method }) => method === 'DELETE')).toBe(false);
    await user.click(within(dialog).getByRole('button', { name: 'Turn Off' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Two-factor turned off for Eve Evaluator'));
    expect(calls).toContainEqual({ method: 'DELETE', url: '/api/dal/members/e1/two-factor' });
    await waitFor(() => expect(screen.getByRole('row', { name: /Eve Evaluator/ })).toHaveTextContent('Off'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Password Link for Eve Evaluator' })).toHaveFocus());
  });

  it("says so when a member's two-factor could not be turned off", async () => {
    members = members.map((member) => ({ ...member, twoFactorEnabled: true }));
    refuse('/two-factor');
    const user = userEvent.setup();
    render(<TeamMembers />);
    await user.click(await screen.findByRole('button', { name: 'Turn Off two-factor for Eve Evaluator' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Turn Off' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Could not turn off two-factor for Eve Evaluator.'));
  });

  // The last director has nobody who can make them a password link.
  it('asks for a second director while there is one, and no longer once there are two', async () => {
    const user = userEvent.setup();
    render(<TeamMembers />);
    const line = await screen.findByText('Add a second director');
    expect(line.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');

    await user.click(screen.getByRole('combobox', { name: 'Role for Eve Evaluator' }));
    await user.click(screen.getByRole('option', { name: 'Director' }));
    await waitFor(() => expect(screen.queryByText('Add a second director')).toBeNull());
  });

  it('says so when a change is refused, and shows the stored list again', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => (init?.method === 'DELETE' ? Response.json({ error: 'x' }, { status: 409 }) : respond(url, init))));
    const user = userEvent.setup();
    render(<TeamMembers />);
    await user.click(await screen.findByRole('button', { name: 'Remove Eve Evaluator' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove member' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Could not remove Eve Evaluator.'));
    expect(screen.getByRole('row', { name: /Eve Evaluator/ })).toBeInTheDocument();
  });
});
