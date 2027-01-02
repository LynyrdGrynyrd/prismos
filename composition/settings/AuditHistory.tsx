'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Download, History, LogIn, LogOut, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useStore } from '@/composition/store';
import type { AuditFilters } from '@/db/audit-filters';
import type { AuditPage } from '@/db/audit-history';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { FieldError } from '@/shared/components/FieldError';
import { hasLikelyYear, YEAR_ERROR } from '@/shared/lib/format-utils';
import { AuditAccessDenied, AuditExportTooLarge, exportAuditMatches, exportAuditPage, readAuditPage } from './export-audit';

type AuditEvent = AuditPage['entries'][number];

const subjects: Record<string, string> = {
  account: 'Account', apiTokens: 'API token', gateReviews: 'Gate review', ideas: 'Idea',
  inviteTokens: 'Invitation', keyResults: 'Key result', objectives: 'Objective', passkey: 'Passkey',
  portfolioSnapshots: 'Portfolio snapshot', portfolios: 'Portfolio', postLaunchReviews: 'Post-launch review',
  projects: 'Project', scenarioProjects: 'Scenario project', scenarios: 'Scenario', scorecardRaters: 'Scorecard rater',
  scorecardScores: 'Scorecard score', scorecards: 'Scorecard', session: 'Session', settings: 'Settings',
  twoFactor: 'Two-factor authentication', user: 'User',
};

const events = {
  create: 'Record created', update: 'Record updated', delete: 'Record deleted',
  'sign-in': 'Sign-ins', 'session-end': 'Session endings', 'gate-review': 'Gate reviews',
} satisfies Record<NonNullable<AuditFilters['event']>, string>;

const initialFilters = { record: '', actor: '', event: '', from: '', through: '' };
// Keep the native date picker visible when enlarged text leaves little room.
const nativeField = 'min-w-0 @max-[11rem]:px-1 @max-[11rem]:text-[clamp(16px,10cqi,1rem)]';
const selectClass = nativeField + ' h-10 w-full rounded-md border border-input bg-background px-2 text-base focus-visible:ring-2 focus-visible:ring-ring md:text-sm';
const filterCell = 'grid min-w-0 grid-cols-1 content-start gap-2';
const compactButton = 'h-auto min-h-9 max-w-full whitespace-normal';

const timestamp = new Intl.DateTimeFormat(undefined, {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit', timeZoneName: 'short', timeZone: 'UTC',
});

function eventLabel({ action, entity, fields }: AuditEvent) {
  if (entity === 'session' && action === 'create') return { Icon: LogIn, title: 'Signed in' };
  if (entity === 'session' && action === 'delete') return { Icon: LogOut, title: 'Session ended' };
  const subject = subjects[entity] ?? entity;
  if (action === 'create') return { Icon: Plus, title: subject + ' created' };
  if (action === 'delete') return { Icon: Trash2, title: subject + ' deleted' };
  if (action !== 'update') return { Icon: History, title: action + ' · ' + entity };
  if (entity === 'projects' && (fields === 'lead' || fields === 'financials')) {
    return { Icon: Pencil, title: 'Project ' + fields + ' updated' };
  }
  const changes = fields.split(',');
  const detail = changes.length > 1 ? changes.length + ' fields' : fields.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return { Icon: Pencil, title: subject + ' updated', detail };
}

function EventRow({ entry, project, onActor }: {
  entry: AuditEvent;
  project: string | undefined;
  onActor: ((id: string) => void) | undefined;
}) {
  const { at, name, actor, entity, action, fields, recordId } = entry;
  const { title, Icon, detail } = eventLabel(entry);
  const iso = new Date(at).toISOString();
  return (
    <li className="wrap-anywhere">
      <details className="group">
        <summary className="grid cursor-pointer list-none grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-0.5 rounded-md px-1 py-3 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring @min-[44rem]:grid-cols-[auto_2fr_1fr_16rem_auto] @max-[14rem]:gap-x-1 @max-[14rem]:px-0 [&::-webkit-details-marker]:hidden">
          <Icon className="@min-[14rem]:row-span-2 size-4 text-primary @min-[44rem]:row-span-1" aria-hidden />
          <span>
            <strong className="font-semibold">{title}</strong>
            {detail && <span className="text-muted-foreground"> · {detail}</span>}
            {entity === 'projects' && <span className="block">{project ?? recordId}</span>}
          </span>
          <span className="col-start-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 @min-[44rem]:contents @max-[14rem]:col-span-full @max-[14rem]:col-start-1">
            <span>{name || actor}</span>
            <time className="text-xs text-muted-foreground tabular-nums @min-[44rem]:text-right" dateTime={iso}>
              {timestamp.format(at)}
            </time>
          </span>
          <ChevronDown className="col-start-3 @min-[14rem]:row-span-2 row-start-1 size-4 text-muted-foreground group-open:rotate-180 @min-[44rem]:col-start-auto @min-[44rem]:row-span-1 @min-[44rem]:row-start-auto" aria-hidden />
        </summary>
        <dl className="mb-3 grid gap-x-4 gap-y-1 rounded-md bg-muted p-3 text-xs sm:grid-cols-[auto_1fr]">
          <dt className="font-semibold">Action, type and record ID</dt>
          <dd><strong>{action} · {entity}</strong> · {recordId}</dd>
          <dt className="font-semibold">Actor</dt>
          <dd className="flex flex-wrap items-baseline gap-x-3">
            <span>{name ? `${name} (${actor})` : actor}</span>
            {onActor && <button type="button" className="min-h-6 cursor-pointer font-medium underline underline-offset-2 print:hidden"
              onClick={() => onActor(actor)}>Filter by actor</button>}
          </dd>
          {fields && <><dt className="font-semibold">Changed fields</dt><dd>{fields.split(',').join(', ')}</dd></>}
          <dt className="font-semibold">Time (UTC)</dt>
          <dd>{iso}</dd>
        </dl>
      </details>
    </li>
  );
}

export function AuditHistory() {
  const role = useStore((s) => s.viewerRole);
  const member = useStore((s) => s.viewer?.id);
  return role === 'director' ? <DirectorHistory key={member} /> : null;
}

type ExportState = { state: 'preparing' | 'finished' | 'failed'; message: string };
const eventCount = (n: number, earlier = false) => n + (earlier ? ' earlier' : '') + (n === 1 ? ' event' : ' events');

function DirectorHistory() {
  const projects = useStore((s) => s.prismProjects);
  const byName = useMemo(() => projects.toSorted((a, b) => a.name.localeCompare(b.name)), [projects]);
  const names = useMemo(() => new Map(projects.map(({ id, name }) => [id, name])), [projects]);
  const [page, setPage] = useState<AuditPage>();
  const [earlier, setEarlier] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [csv, setCsv] = useState<ExportState>();
  const exporting = csv?.state === 'preparing';
  const busy = pending || exporting;
  const download = useRef<AbortController | null>(null);
  useEffect(() => () => download.current?.abort(), []);
  const [filters, setFilters] = useState(initialFilters);
  const { record, actor, event, from, through } = filters;
  const hasFilters = Object.values(filters).some(Boolean);
  const fromError = !hasLikelyYear(from) && YEAR_ERROR;
  const throughError = !hasLikelyYear(through) ? YEAR_ERROR :
    !fromError && through && through < from && 'Choose an end date on or after the start date.';
  const actorInput = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLSelectElement>(null);
  const submit = useRef<HTMLButtonElement>(null);

  function filterBy(change: Partial<typeof initialFilters>) {
    setFilters({ ...filters, ...change });
    setPage(undefined);
    setFailed(false);
    setCsv(undefined);
  }

  function chooseActor(id: string) {
    filterBy({ actor: id });
    actorInput.current?.focus();
  }

  async function read(before?: number) {
    if (busy || fromError || throughError) return;
    setCsv(undefined);
    setPending(true);
    setFailed(false);
    try {
      setPage(await readAuditPage(filters, before));
      setEarlier(before !== undefined);
    } catch {
      setFailed(true);
      setPage(undefined);
    } finally {
      setPending(false);
    }
  }

  async function exportAll() {
    if (download.current) {
      download.current.abort();
      download.current = null;
      setCsv({ state: 'finished', message: 'Export cancelled.' });
      return;
    }
    const controller = new AbortController();
    download.current = controller;
    setCsv({ state: 'preparing', message: 'Preparing CSV…' });
    try {
      const count = await exportAuditMatches(filters, controller.signal, (events) =>
        setCsv({ state: 'preparing', message: 'Preparing CSV · ' + eventCount(events) }));
      if (!controller.signal.aborted) setCsv({ state: 'finished', message: 'CSV ready for ' + eventCount(count) + '.' });
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof AuditAccessDenied) setPage(undefined);
      setCsv({ state: 'failed', message: error instanceof AuditExportTooLarge
        ? 'This export exceeds 50,000 events or 16 MiB. Narrow the filters and try again. No file was downloaded.'
        : 'Could not export every matching event. Check your access and try again. No file was downloaded.' });
    } finally {
      if (download.current === controller) download.current = null;
    }
  }

  const count = page?.entries.length;
  const status = count ? eventCount(count, earlier) : hasFilters ? 'No changes match these filters.' : 'No changes recorded.';

  return (
    <section aria-labelledby="history" className="@container min-w-0 rounded-xl border bg-card p-3 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SectionHeader title="Audit history" id="history" className="mb-0 flex-1" />
        {page && <Button type="button" variant="ghost" size="sm" className={compactButton + ' print:hidden'} disabled={busy}
          onClick={() => { setPage(undefined); setCsv(undefined); submit.current?.focus(); }}>
          <ChevronUp aria-hidden /> Hide changes
        </Button>}
      </div>
      <form className="grid grid-cols-1 gap-3 print:hidden @min-[24rem]:grid-cols-2 @min-[42rem]:grid-cols-3" onSubmit={(e) => { e.preventDefault(); void read(); }}>
        <div className={filterCell}>
          <Label htmlFor="audit-project">Project</Label>
          <select ref={picker} id="audit-project" className={selectClass}
            disabled={busy} value={record.trim()} onChange={(e) => filterBy({ record: e.target.value })}>
            <option value="">All records</option>
            {record.trim() && !names.has(record.trim()) && <option value={record.trim()} disabled>Other record</option>}
            {byName.map(({ id, name }, index) => (
              <option key={id} value={id}>
                {name}{(byName[index - 1]?.name === name || byName[index + 1]?.name === name) && ' · ' + id}
              </option>
            ))}
          </select>
        </div>
        <div className={filterCell}>
          <Label htmlFor="audit-record">Record ID</Label>
          <Input id="audit-record" autoComplete="off" maxLength={256} disabled={busy} value={record}
            onChange={(e) => filterBy({ record: e.target.value })} />
        </div>
        <div className={filterCell}>
          <Label htmlFor="audit-actor">Actor ID</Label>
          <Input ref={actorInput} id="audit-actor" autoComplete="off" maxLength={256} disabled={busy} value={actor}
            onChange={(e) => filterBy({ actor: e.target.value })} />
        </div>
        <div className={filterCell}>
          <Label htmlFor="audit-event">Event</Label>
          <select id="audit-event" className={selectClass} disabled={busy} value={event}
            onChange={(e) => filterBy({ event: e.target.value })}>
            <option value="">All events</option>
            {Object.entries(events).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className={filterCell}>
          <Label htmlFor="audit-from">From (UTC)</Label>
          <Input id="audit-from" type="date" className={nativeField} disabled={busy} value={from}
            aria-invalid={!!fromError} aria-describedby={fromError ? 'audit-from-error' : undefined}
            onChange={(e) => filterBy({ from: e.target.value })} />
          {fromError && <FieldError id="audit-from-error">{fromError}</FieldError>}
        </div>
        <div className={filterCell}>
          <Label htmlFor="audit-through">Through (UTC)</Label>
          <Input id="audit-through" type="date" className={nativeField} disabled={busy} value={through}
            aria-invalid={!!throughError} aria-describedby={throughError ? 'audit-through-error' : undefined}
            onChange={(e) => filterBy({ through: e.target.value })} />
          {throughError && <FieldError id="audit-through-error">{throughError}</FieldError>}
        </div>
        <div className="col-span-full flex flex-wrap gap-2">
          <Button ref={submit} type="submit" className="h-auto min-h-10 max-w-full grow whitespace-normal sm:grow-0" disabled={busy || !!fromError || !!throughError}>
            <History aria-hidden /> {pending ? 'Loading…' : page ? 'Latest changes' : 'View changes'}
          </Button>
          {hasFilters && <Button type="button" variant="ghost" className="h-auto min-h-10 max-w-full whitespace-normal" disabled={busy}
            onClick={() => { filterBy(initialFilters); picker.current?.focus(); }}>Clear filter</Button>}
        </div>
      </form>
      {failed && <p role="alert" className="mt-4 text-sm">Could not load the audit history. Check your access and try again.</p>}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p role="status" className="text-muted-foreground not-empty:my-3">
          {pending ? 'Loading changes…' : page && status}
        </p>
        {page && page.entries.length > 0 && <div className="my-2 flex min-w-0 flex-wrap gap-2 print:hidden">
          <Button type="button" variant="outline" size="sm" className={compactButton} disabled={busy}
            onClick={() => { setCsv(undefined); exportAuditPage(page); }}>
            <Download aria-hidden /> Export page to CSV
          </Button>
          <Button type="button" variant="outline" size="sm" className={compactButton} disabled={pending} onClick={exportAll}>
            {exporting ? <><X aria-hidden /> Cancel export</> : <><Download aria-hidden /> Export all matches to CSV</>}
          </Button>
          {page.next && <Button type="button" variant="outline" size="sm" className={compactButton} disabled={busy} onClick={() => read(page.next!)}>Older changes</Button>}
        </div>}
      </div>
      {csv?.state === 'failed' ? <FieldError className="mb-3">{csv.message}</FieldError> :
        <p role="status" className="text-sm text-muted-foreground not-empty:mb-3 print:hidden">{csv?.message}</p>}
      {page && page.entries.length > 0 && (
        <ol className="divide-y border-t text-sm" aria-busy={pending}>
          {page.entries.map((entry) => (
            <EventRow key={entry.id} entry={entry} project={names.get(entry.recordId)}
              onActor={busy || actor.trim() === entry.actor ? undefined : chooseActor} />
          ))}
        </ol>
      )}
    </section>
  );
}
