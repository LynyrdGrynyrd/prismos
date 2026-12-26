import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AgentChange } from '@/composition/public-api/undo-change';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock('sonner', () => ({ toast }));
const reload = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock('@/composition/store/reload-shared-data', () => ({ reloadSharedData: reload }));

import { useStore } from '@/composition/store';
import { AgentChanges } from '../AgentChanges';

const AT = Date.parse('2026-12-26T12:00:00Z');
const created = new Date(AT).toISOString();
const RISK: AgentChange = {
  id: 'c1', at: AT, memberName: 'Dana Reyes', tokenName: 'Claude', recordName: 'Robo-Picker', undoneBy: null, mayUndo: true,
  changes: [{ field: 'risk', before: null, after: { id: 'r1', title: 'The gripper supplier closes', category: 'supply', likelihood: 'medium', impact: 'high', status: 'open', agent: 'Claude', createdAt: created } }],
};
const IDEA: AgentChange = {
  id: 'c2', at: AT, memberName: 'Vic', tokenName: 'Nightly check', recordName: 'A quieter motor', undoneBy: null, mayUndo: false,
  changes: [{ field: 'idea', before: null, after: { id: 'i1', title: 'A quieter motor', description: '', submittedBy: 'Vic', agent: 'Nightly check', submittedAt: created, status: 'submitted', createdAt: created, updatedAt: created } }],
};

let stored: AgentChange[] = [];
let undoAnswer = () => Response.json({ ok: true });
const fetched = vi.fn(async (url: string, init?: RequestInit) => {
  if (init?.method !== 'POST') return Response.json(stored);
  const answer = undoAnswer();
  if (answer.ok) stored = stored.map((change) => (url.includes(`/${change.id}/`) ? { ...change, undoneBy: 'Dana Reyes', mayUndo: false } : change));
  return answer;
});
const reads = () => fetched.mock.calls.filter(([, init]) => init === undefined).map(([url]) => url);

describe('Changed by agents', () => {
  beforeEach(() => {
    stored = [IDEA, RISK];
    undoAnswer = () => Response.json({ ok: true });
    vi.stubGlobal('fetch', fetched);
    useStore.setState({ viewerRole: 'director', prismProjects: [makeProject({ id: 'p1' })] });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('lists who, through which agent and what, with Undo only where the server says this member may', async () => {
    const { container } = render(<main><AgentChanges /></main>);
    const [idea, risk] = within(await screen.findByRole('region', { name: 'Changed by agents' })).getAllByRole('listitem');
    expect(idea).toHaveTextContent('Added the idea “A quieter motor”Dec 26, 2026 · Nightly check, for Vic');
    expect(within(idea!).queryByRole('button')).toBeNull();
    expect(risk).toHaveTextContent('Added the risk “The gripper supplier closes” to Robo-PickerDec 26, 2026 · Claude, for Dana Reyes');
    expect(within(risk!).getByRole('button', { name: 'Undo: Added the risk “The gripper supplier closes” to Robo-Picker' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('undoes one, says who did, and shows what is stored again', async () => {
    render(<AgentChanges />);
    await userEvent.dblClick(await screen.findByRole('button', { name: /^Undo: Added the risk/ }));
    expect(await screen.findByText(/· Undone by Dana Reyes$/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('region', { name: 'Changed by agents' })).toHaveFocus();
    expect(fetched.mock.calls.filter(([, init]) => init?.method === 'POST').map(([url]) => url)).toEqual(['/api/dal/agent-changes/c1/undo']);
    expect(reload).toHaveBeenCalledExactlyOnceWith(['projects', 'ideas']);
  });

  it('says why when it cannot', async () => {
    undoAnswer = () => Response.json({ error: 'Someone has changed this risk since, so it stays.' }, { status: 409 });
    render(<AgentChanges />);
    await userEvent.click(await screen.findByRole('button', { name: /^Undo/ }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Someone has changed this risk since, so it stays.'));
    expect(toast.success).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });

  it('asks for one project’s changes, again once the project has changed', async () => {
    stored = [];
    const { container } = render(<AgentChanges projectId="p1" />);
    await waitFor(() => expect(reads()).toEqual(['/api/dal/agent-changes?record=p1']));
    expect(container).toBeEmptyDOMElement();
    stored = [RISK];
    act(() => useStore.setState({ prismProjects: [makeProject({ id: 'p1', updatedAt: created })] }));
    expect(await screen.findByRole('listitem')).toHaveTextContent('Added the risk “The gripper supplier closes”Dec 26');
    expect(reads()).toHaveLength(2);
  });

  it('is not there in browser mode, which has no agents, and asks no server', () => {
    useStore.setState({ viewerRole: null });
    const { container } = render(<AgentChanges />);
    expect(container).toBeEmptyDOMElement();
    expect(fetched).not.toHaveBeenCalled();
  });
});
