import { toast } from 'sonner';
import { dataProblem } from '@/composition/data/data-problem';
import { useStore } from '@/composition/store';
import type { AuditPage } from '@/db/audit-history';
import { csvRow } from '@/modules/projects/model';
import { downloadCsv } from '@/shared/lib/download-csv';
import * as z from '@/shared/lib/zod';

const id = z.int().positive();
const pageSchema = z.object({
  entries: z.array(z.object({
    id, at: z.int().refine((value) => Number.isFinite(new Date(value).getTime())),
    actor: z.string(), name: z.string().nullable(), action: z.string(),
    entity: z.string(), recordId: z.string(), fields: z.string(),
  })).max(50),
  next: id.nullable(),
});

export class AuditAccessDenied extends Error {}
export class AuditExportTooLarge extends Error {}

export async function readAuditPage(filters: Record<string, string>, before?: number, signal?: AbortSignal): Promise<AuditPage> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value.trim()) params.set(key, value.trim());
  }
  if (before) params.set('before', String(before));
  const response = await fetch('/api/dal/audit' + (params.size ? '?' + params : ''), { cache: 'no-store', signal: signal ?? null });
  if (response.status === 401 || response.status === 403) throw new AuditAccessDenied();
  if (!response.ok) throw new Error('Audit history unavailable');
  return pageSchema.parse(await response.json());
}

const header = csvRow(['Event ID', 'Time (UTC)', 'Actor ID', 'Action', 'Record type', 'Record ID', 'Changed fields']);
const rows = ({ entries }: AuditPage) => entries.map(({ id, at, actor, action, entity, recordId, fields }) =>
  csvRow([id, new Date(at).toISOString(), actor, action, entity, recordId, fields])).join('\r\n');

export function exportAuditPage(page: AuditPage) {
  const problem = dataProblem();
  if (problem) {
    toast.error(problem);
    return;
  }
  const first = page.entries[0];
  const last = page.entries.at(-1);
  if (!first || !last) return;
  downloadCsv(`pippin-audit-page-${first.id}-${last.id}.csv`, header + '\r\n' + rows(page));
}

/** Start at the newest matching event. Each next page reads strictly below the previous one, even as new events arrive. */
export async function exportAuditMatches(
  filters: Record<string, string>, signal: AbortSignal, progress: (events: number) => void,
) {
  const director = useStore.getState().viewer?.id;
  function checkAccess() {
    const { viewer, viewerRole } = useStore.getState();
    if (viewerRole !== 'director' || viewer?.id !== director) throw new AuditAccessDenied();
    if (signal.aborted || dataProblem()) throw new Error('Audit export interrupted');
  }
  checkAccess();
  const chunks = [header];
  const encoder = new TextEncoder();
  let bytes = encoder.encode(header).length + 3; // The download adds a UTF-8 byte order mark.
  let count = 0;
  let first: number | undefined;
  let before: number | undefined;
  while (true) {
    const page = await readAuditPage(filters, before, signal);
    checkAccess();
    if (!page.entries.length) throw new Error('Expected matching events');
    first ??= page.entries[0]!.id;
    for (const entry of page.entries) {
      if (before !== undefined && entry.id >= before) throw new Error('Unexpected audit order');
      before = entry.id;
    }
    if (page.next !== null && page.next !== before) throw new Error('Invalid audit cursor');
    const chunk = '\r\n' + rows(page);
    bytes += encoder.encode(chunk).length;
    count += page.entries.length;
    if (bytes > 16 * 1024 * 1024 || count > 50_000 || (count === 50_000 && page.next !== null)) throw new AuditExportTooLarge();
    chunks.push(chunk);
    if (page.next === null) break;
    progress(count);
  }
  downloadCsv(`pippin-audit-all-${first}-${before}.csv`, chunks.join(''));
  return count;
}
