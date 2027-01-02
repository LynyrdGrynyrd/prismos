import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { useStore } from '@/composition/store';
import { downloadCsv } from '@/shared/lib/download-csv';
import { AuditHistory } from '../AuditHistory';

vi.mock('@/shared/lib/download-csv', () => ({ downloadCsv: vi.fn() }));

const entry = {
  id: 25, at: Date.parse('2026-08-05T00:04:03Z'), actor: 'director1', name: 'Ada',
  entity: 'projects', action: 'update', fields: 'lead,version', recordId: 'film',
};
const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  useStore.setState({ viewerRole: 'director', loadFailures: [] });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  useStore.setState(useStore.getInitialState());
});

it('retains the search across older pages and refresh, clears stale results on edit and resets all filters', async () => {
  const request = vi.fn().mockImplementation(() => Response.json({ entries: [entry], next: 25 }));
  vi.stubGlobal('fetch', request);
  const { container } = render(<AuditHistory />);
  change('Record ID', entry.recordId);
  change('Event', 'update');
  change('From (UTC)', '2026-08-01');
  change('Through (UTC)', '2026-08-05');
  fireEvent.click(screen.getByText('View changes'));
  fireEvent.click(await screen.findByText('Project updated'));
  fireEvent.click(screen.getByText('Filter by actor'));
  expect(screen.getByLabelText('Actor ID')).toHaveValue(entry.actor);
  expect(screen.queryByText('Project updated')).toBeNull();
  fireEvent.click(screen.getByText('View changes'));
  fireEvent.click(await screen.findByText('Older changes'));
  expect(await screen.findByText('1 earlier event')).toBeVisible();
  fireEvent.click(screen.getByText('Latest changes'));
  expect(await screen.findByText('1 event')).toBeVisible();
  const filters = { record: 'film', actor: 'director1', event: 'update', from: '2026-08-01', through: '2026-08-05' };
  const params = (i: number) => Object.fromEntries(new URL(request.mock.calls[i]![0], 'http://localhost').searchParams);
  expect(params(1)).toEqual(filters);
  expect(params(2)).toEqual({ ...filters, before: '25' });
  expect(params(3)).toEqual(filters);
  expect(await axe(container)).toHaveNoViolations();
  change('Through (UTC)', '2026-08-06');
  expect(screen.queryByText('Export page to CSV')).toBeNull();
  fireEvent.click(screen.getByText('Clear filter'));
  for (const label of ['Actor ID', 'Record ID', 'Event', 'From (UTC)', 'Through (UTC)']) {
    expect(screen.getByLabelText(label)).toHaveValue('');
  }
  fireEvent.click(screen.getByText('View changes'));
  await screen.findByText('1 event');
  expect(request.mock.calls[4]?.[0]).toBe('/api/dal/audit');
}, 20_000);

it('refuses reversed UTC dates or implausible years before reading', () => {
  const request = vi.fn();
  vi.stubGlobal('fetch', request);
  render(<AuditHistory />);
  change('From (UTC)', '0027-08-02');
  expect(screen.getByRole('alert')).toHaveTextContent('Enter a year from 2000 to 2099');
  change('From (UTC)', '2026-08-02');
  change('Through (UTC)', '2026-08-01');
  expect(screen.getByRole('alert')).toHaveTextContent(/on or after/);
  fireEvent.click(screen.getByText('View changes'));
  expect(request).not.toHaveBeenCalled();
});

it('exports the visible page as spreadsheet-safe metadata, without names or values, and never after a failed read', async () => {
  const sample = { ...entry, actor: '  =2+2', recordId: '+A,"7"', value: 'private text' };
  const request = vi.fn().mockResolvedValueOnce(Response.json({ entries: [sample], next: 25 }))
    .mockResolvedValueOnce(new Response(null, { status: 403 }));
  vi.stubGlobal('fetch', request);
  render(<AuditHistory />);
  fireEvent.click(screen.getByText('View changes'));
  const button = await screen.findByText('Export page to CSV');
  fireEvent.click(button);
  expect(request).toHaveBeenCalledOnce();
  expect(downloadCsv).toHaveBeenCalledWith('pippin-audit-page-25-25.csv',
    'Event ID,Time (UTC),Actor ID,Action,Record type,Record ID,Changed fields\r\n' +
    '25,2026-08-05T00:04:03.000Z,\'  =2+2,update,projects,"\'+A,""7""","lead,version"');
  act(() => useStore.setState({ loadFailures: ['projects'] }));
  fireEvent.click(button);
  expect(downloadCsv).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByText('Latest changes'));
  await screen.findByText(/Could not load/);
  expect(screen.queryByText('Export page to CSV')).toBeNull();
});

const exportAll = () => fireEvent.click(screen.getByRole('button', { name: 'Export all matches to CSV' }));

it('exports all matches from the newest event even when viewing an older page, with one safe CSV header', async () => {
  const sample = { ...entry, actor: '  +2', recordId: '@a/b', value: 'private text' };
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json({ entries: [sample], next: 25 }))
    .mockResolvedValueOnce(Response.json({ entries: [{ ...sample, id: 9 }], next: null }))
    .mockResolvedValueOnce(Response.json({ entries: [{ ...sample, id: 31 }, sample], next: 25 }))
    .mockResolvedValueOnce(Response.json({ entries: [{ ...sample, id: 9 }], next: null }));
  vi.stubGlobal('fetch', request);
  render(<AuditHistory />);
  change('Record ID', sample.recordId);
  change('Event', 'update');
  change('From (UTC)', '2026-08-05');
  fireEvent.click(screen.getByText('View changes'));
  fireEvent.click(await screen.findByText('Older changes'));
  await screen.findByText('1 earlier event');
  exportAll();
  await screen.findByText('CSV ready for 3 events.');
  const url = '/api/dal/audit?record=%40a%2Fb&event=update&from=2026-08-05';
  expect(request.mock.calls.slice(2).map(([path]) => path)).toEqual([url, url + '&before=25']);
  expect(downloadCsv).toHaveBeenCalledOnce();
  expect(downloadCsv).toHaveBeenCalledWith('pippin-audit-all-31-9.csv', [
    'Event ID,Time (UTC),Actor ID,Action,Record type,Record ID,Changed fields',
    ...[31, 25, 9].map((id) => id + ",2026-08-05T00:04:03.000Z,'  +2,update,projects,'@a/b,\"lead,version\""),
  ].join('\r\n'));
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  expect(screen.queryByText('Older changes')).toBeNull();
  change('Event', 'delete');
  expect(screen.queryByText(/CSV ready/)).toBeNull();
});

it.each([
  ['failed read', () => new Response(null, { status: 503 })],
  ['repeated event', () => Response.json({ entries: [entry], next: null })],
  ['out of order', () => Response.json({ entries: [{ ...entry, id: 5 }, { ...entry, id: 6 }], next: null })],
  ['wrong cursor', () => Response.json({ entries: [{ ...entry, id: 5 }], next: 3 })],
  ['missing cursor', () => Response.json({ entries: [{ ...entry, id: 5 }] })],
  ['missing results', () => Response.json({ entries: [], next: null })],
  ['invalid ID', () => Response.json({ entries: [{ ...entry, id: '../record' }], next: null })],
] as const)('refuses a partial CSV after a %s on a later page', async (_, result) => {
  const request = vi.fn().mockImplementationOnce(() => Response.json({ entries: [entry], next: 25 }))
    .mockImplementationOnce(() => Response.json({ entries: [entry], next: 25 }))
    .mockImplementationOnce(result);
  vi.stubGlobal('fetch', request);
  render(<AuditHistory />);
  fireEvent.click(screen.getByText('View changes'));
  await screen.findByText('1 event');
  exportAll();
  expect(await screen.findByRole('alert')).toHaveTextContent('No file was downloaded.');
  expect(downloadCsv).not.toHaveBeenCalled();
  expect(request).toHaveBeenCalledTimes(3);
  expect(screen.getByText('Older changes')).toBeEnabled();
});

it.each(['cancel', 'change director', 'lose role', 'unread projects'])('discards a late export response on %s', async (reason) => {
  const last = Promise.withResolvers<Response>();
  const request = vi.fn().mockImplementationOnce(() => Response.json({ entries: [entry], next: 25 }))
    .mockImplementationOnce(() => Response.json({ entries: [entry], next: 25 }))
    .mockReturnValueOnce(last.promise);
  vi.stubGlobal('fetch', request);
  render(<AuditHistory />);
  fireEvent.click(screen.getByText('View changes'));
  await screen.findByText('1 event');
  exportAll();
  await screen.findByText('Preparing CSV · 1 event');
  expect(screen.getByText('Older changes')).toBeDisabled();
  expect(screen.getByLabelText('Event')).toBeDisabled();
  const signal = request.mock.calls[2]![1].signal;
  if (reason === 'cancel') {
    fireEvent.click(screen.getByText('Cancel export'));
    expect(screen.getByText('Export cancelled.')).toBeVisible();
  } else if (reason === 'unread projects') {
    act(() => useStore.setState({ loadFailures: ['projects'] }));
  } else {
    act(() => useStore.setState(reason === 'lose role' ? { viewerRole: 'viewer' } : { viewer: { id: 'other', name: 'Toni' } }));
    expect(screen.queryByText('Export page to CSV')).toBeNull();
  }
  if (reason !== 'unread projects') expect(signal.aborted).toBe(true);
  await act(async () => last.resolve(Response.json({ entries: [{ ...entry, id: 15 }], next: null })));
  expect(downloadCsv).not.toHaveBeenCalled();
});

it('clears the visible page as well when the server denies access during an export', async () => {
  const request = vi.fn().mockResolvedValueOnce(Response.json({ entries: [entry], next: null }))
    .mockResolvedValueOnce(new Response(null, { status: 403 }));
  vi.stubGlobal('fetch', request);
  render(<AuditHistory />);
  fireEvent.click(screen.getByText('View changes'));
  await screen.findByText('1 event');
  exportAll();
  expect(await screen.findByRole('alert')).toHaveTextContent('No file was downloaded.');
  expect(screen.queryByText('Export page to CSV')).toBeNull();
  expect(screen.queryByText('Project updated')).toBeNull();
  expect(downloadCsv).not.toHaveBeenCalled();
});

it('counts UTF-8 bytes across pages and refuses an oversized file before downloading', async () => {
  const fields = 'é'.repeat(85_000);
  const page = (top: number, next: number | null) => ({ ok: true, json: () => ({
    entries: Array.from({ length: 50 }, (_, index) => ({ ...entry, fields, id: top - index })), next,
  }) });
  const request = vi.fn().mockResolvedValueOnce(Response.json({ entries: [entry], next: null }))
    .mockResolvedValueOnce(page(100, 51)).mockResolvedValueOnce(page(50, null));
  vi.stubGlobal('fetch', request);
  render(<AuditHistory />);
  fireEvent.click(screen.getByText('View changes'));
  await screen.findByText('1 event');
  exportAll();
  expect(await screen.findByRole('alert')).toHaveTextContent('16 MiB');
  expect(request).toHaveBeenCalledTimes(3);
  expect(downloadCsv).not.toHaveBeenCalled();
});
