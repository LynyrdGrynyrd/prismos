import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import { TeamMembers } from '../TeamMembers';

type Member = { id: string; name: string; email: string; role: string; twoFactorEnabled: boolean; you: boolean };
let members: Member[] = [];
const calls: { method: string; url: string; body?: string }[] = [];

function respond(url: string, init?: RequestInit) {
  const method = init?.method ?? 'GET';
  calls.push({ method, url, ...(typeof init?.body === 'string' ? { body: init.body } : {}) });
  const id = url.split('/').at(-1);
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

// D-19: a director sees who has joined, changes a member's role and removes a member, never themselves.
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
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => respond(url, init)));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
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
