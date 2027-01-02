'use client';

import { FileSearch } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { exportedCell } from '@/modules/projects/model';
import { FilterChip } from '@/shared/components/FilterChip';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { STATUS_TONE } from '@/shared/components/status-tone';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/shared/ui/dialog';
import { Input as SearchInput } from '@/shared/ui/input';
import { csvNameKey } from '../csv-import';
import type { Input, Source } from '../migration/gate-files';
import type { Reconciliation } from '../migration/reconciliation';
import { choicesFor } from '../migration/review';
import { fieldName, shown } from './migration-format';

export function SourceLink({ source }: { source: Source }) {
  return (
    <Dialog>
      <DialogTrigger className="inline-flex min-h-9 max-w-full items-center gap-1 rounded-sm py-1 text-left text-sm wrap-anywhere text-primary underline underline-offset-4 hover:decoration-2 focus-visible:ring-2 focus-visible:ring-ring md:min-h-7">
        <FileSearch className="size-4 shrink-0" aria-hidden />
        {source.file} · {source.location}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="pr-5 wrap-anywhere">{source.file}</DialogTitle>
          <DialogDescription className="wrap-anywhere">{source.location}</DialogDescription>
        </DialogHeader>
        <blockquote className="rounded-md border bg-muted/40 p-4 whitespace-pre-wrap wrap-anywhere">
          <span className="block text-sm text-muted-foreground">{source.label}</span>
          <strong>{source.raw || 'Blank cell'}</strong>
        </blockquote>
      </DialogContent>
    </Dialog>
  );
}

function ReviewField({ input, value, current, choose, goToReview, nextConflict, target }: {
  input: Input;
  value: string | undefined;
  current: string | undefined;
  choose: (value: string) => void;
  goToReview: (() => void) | undefined;
  nextConflict: (() => void) | undefined;
  target: boolean;
}) {
  const id = useId();
  const options = choicesFor(input);
  const multiple = options.length > 1;
  const label = fieldName(input.field);
  const headings = [...new Set(input.sources.map((source) => source.label))]
    .filter((heading) => heading.toLowerCase().replaceAll('_', ' ') !== label.toLowerCase());
  return (
    <div className="grid items-start gap-2 py-3 text-sm md:grid-cols-[minmax(12rem,32%)_1fr]">
      <div>
        <div className="flex flex-wrap items-center gap-2 font-medium">
          {label}
          {value === undefined && <StatusBadge tone="warning">Conflict</StatusBadge>}
          {value === '' && <StatusBadge tone="neutral">Skipped</StatusBadge>}
          {multiple && value && <StatusBadge tone="success">Selected</StatusBadge>}
        </div>
        {current !== undefined && <p className="mt-1 text-sm tabular-nums">Current {shown(input.field, current)}</p>}
        {headings.length > 0 && <p className="text-xs wrap-anywhere text-muted-foreground">From {headings.join(', ')}</p>}
      </div>
      <div className="flex min-w-0 flex-col gap-1" data-jump={target || undefined} role={multiple ? 'radiogroup' : 'group'} aria-label={label}>
        {options.map((option, index) => (
          <div key={option} className={cn(
            'grid items-start gap-x-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]',
            multiple && 'rounded-md border px-2 py-1 sm:px-3',
            multiple && value === option && 'border-primary bg-primary/5',
          )}>
            <label className="flex min-h-9 cursor-pointer items-center gap-2 py-1 font-medium tabular-nums wrap-anywhere md:min-h-7">
              <input
                type={multiple ? 'radio' : 'checkbox'}
                name={id}
                checked={value === option}
                aria-label={multiple ? shown(input.field, option) : `Include ${label}`}
                aria-describedby={multiple ? `${id}-sources-${index}` : `${id}-value ${id}-sources-${index}`}
                onChange={(event) => choose(event.target.checked ? option : '')}
                className="size-4 shrink-0 accent-primary"
              />
              <span id={multiple ? undefined : `${id}-value`}>{shown(input.field, option)}</span>
            </label>
            <div id={`${id}-sources-${index}`} className="flex min-w-0 flex-col items-start">
              {input.sources.filter((source) => source.value === option).map((source, i) => <SourceLink key={i} source={source} />)}
            </div>
          </div>
        ))}
        {multiple && (
          <label className="flex min-h-9 cursor-pointer items-center gap-2 px-3 py-1">
            <input type="radio" name={id} checked={value === ''} onChange={() => choose('')} className="size-4 accent-primary" />
            Skip this field
          </label>
        )}
      </div>
      {multiple && value !== undefined && nextConflict && (
        <Button type="button" size="sm" variant="outline" className="h-auto min-h-9 justify-self-start whitespace-normal md:col-start-2" onClick={nextConflict}>
          Next conflict
        </Button>
      )}
      {multiple && goToReview && (
        <button type="button" className="sr-only focus:not-sr-only focus:underline md:col-start-2" onClick={goToReview}>
          Jump to the review button
        </button>
      )}
    </div>
  );
}

const PAGE_SIZE = 20;

export function matchesSource(source: Source, term: string) {
  return [source.file, source.location, source.label, source.raw].some((part) => part.toLowerCase().includes(term));
}

function Omissions({ label, items, term }: {
  label: string;
  items: (Source & { project?: string; reason?: string })[];
  term: string;
}) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const visible = items.filter((item) => !term || matchesSource(item, term) || item.project?.toLowerCase().includes(term) || item.reason?.toLowerCase().includes(term));
  if (!visible.length) return null;
  return (
    <details className="rounded-md border p-3 text-sm">
      <summary className="cursor-pointer font-medium">{label} ({visible.length})</summary>
      <ul className="mt-2 divide-y">
        {visible.slice(0, limit).map((source, i) => (
          <li key={i} className="grid items-center gap-1 py-2 wrap-anywhere sm:grid-cols-3">
            <div>
              {source.project && <p className="font-medium">{source.project}</p>}
              {source.label}{source.raw && ' · ' + source.raw}
            </div>
            <span>{source.reason ?? 'No reading in these files. Existing values stay unchanged.'}</span>
            <SourceLink source={source} />
          </li>
        ))}
      </ul>
      {limit < visible.length && (
        <Button size="sm" variant="outline" onClick={() => setLimit(limit + PAGE_SIZE)}>Show more</Button>
      )}
    </details>
  );
}

type Filter = 'all' | 'disagreements' | 'skipped' | 'attention';

function ProjectSummary({ project }: { project: Reconciliation['projects'][number] }) {
  const { attention, selected, name, match, reason } = project;
  const { Icon, text } = STATUS_TONE[attention ? 'warning' : selected ? 'success' : 'neutral'];
  return (
    <summary className="cursor-pointer py-3 wrap-anywhere">
      <span className="font-semibold">{name}</span>
      <span className="ml-2 text-sm text-muted-foreground">{match} · {selected} selected</span>
      <span className={cn('mt-1 flex items-center gap-1.5 text-sm font-medium', text)}>
        <Icon className="size-4 shrink-0" aria-hidden />
        {reason ?? 'Ready for review'}
      </span>
    </summary>
  );
}

export function MigrationInputs({ review, choose, busy, goToReview, error, incomplete }: {
  review: Reconciliation;
  choose: (input: Input, value: string) => void;
  busy: boolean;
  goToReview: () => void;
  error: string;
  incomplete: { name: string; gaps: string }[];
}) {
  const { batch, choices, conflicts, selected, skippedInputs: skipped, attention } = review;
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [page, setPage] = useState(0);
  const [jump, setJump] = useState<{ input: Input } | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const term = query.trim().toLowerCase();
  const fields = useMemo(() => batch.projects.flatMap((project) => project.fields), [batch]);
  const disputes = useMemo(() => new Set(fields.filter((input) => choicesFor(input).length > 1)), [fields]);
  const projects = review.projects.flatMap((project) => {
    const { name, fields } = project;
    if (filter === 'attention' && !project.attention) return [];
    const byName = name.toLowerCase().includes(term);
    const matching = fields.filter((input) => {
      if (filter === 'disagreements' && !disputes.has(input)) return false;
      if (filter === 'skipped' && choices.get(input) !== '') return false;
      return byName || fieldName(input.field).toLowerCase().includes(term)
        || input.sources.some((source) => matchesSource(source, term) || source.value.includes(term));
    });
    return matching.length ? [{ project, fields: matching }] : [];
  });
  const start = Math.min(page, Math.max(0, Math.ceil(projects.length / PAGE_SIZE) - 1)) * PAGE_SIZE;
  const visible = projects.slice(start, start + PAGE_SIZE);

  function show(next: Filter) {
    setFilter(next);
    setPage(0);
  }

  // A filter never changes the scope of the import. A blocking input may be on any page.
  function reveal(input: Input | undefined) {
    if (!input) return;
    setQuery('');
    setFilter('all');
    setPage(Math.floor(batch.projects.findIndex((project) => project.fields.includes(input)) / PAGE_SIZE));
    setJump({ input });
  }
  function findConflict() {
    reveal(fields.find((input) => review.decisions.get(input) === undefined));
  }

  useEffect(() => {
    if (!jump) return;
    const group = list.current?.querySelector('[data-jump]');
    const control = group?.querySelector<HTMLInputElement>('input:checked') ?? group?.querySelector<HTMLInputElement>('input');
    const project = control?.closest('details');
    if (project) project.open = true;
    control?.focus();
    control?.scrollIntoView?.({ block: 'center' });
  }, [jump]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <div role="status" className="flex flex-wrap items-center gap-2">
          <span>{batch.files.length} {batch.files.length === 1 ? 'file' : 'files'} ·</span>
          <span>{batch.projects.length} {batch.projects.length === 1 ? 'project' : 'projects'}</span>
          <span>· {selected} {selected === 1 ? 'input' : 'inputs'} selected</span>
          {conflicts > 0 && <StatusBadge tone="warning">{conflicts} {conflicts === 1 ? 'conflict' : 'conflicts'} to resolve</StatusBadge>}
          {attention > 0 && <StatusBadge tone="warning">{attention} {attention === 1 ? 'project needs' : 'projects need'} attention</StatusBadge>}
          {review.ready > 0 && <StatusBadge tone="success">{review.ready} ready for review</StatusBadge>}
          {review.skipped > 0 && <StatusBadge tone="neutral">{review.skipped} {review.skipped === 1 ? 'project' : 'projects'} skipped</StatusBadge>}
          {!batch.projects.length && <p>Check the project names and field labels in your files.</p>}
        </div>
        {conflicts > 0 && <Button size="sm" variant="outline" onClick={findConflict}>Find conflict</Button>}
      </div>
      {fields.length + batch.skipped.length + batch.missing.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput type="search" className="min-w-0 max-w-sm" aria-label="Search inputs and sources" placeholder="Project, field or source"
            value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} />
          <div className="flex min-w-0 flex-wrap gap-2 [&_button]:max-w-full [&_button]:wrap-anywhere max-sm:[&_button]:px-1.5" role="group" aria-label="Filter inputs">
            <FilterChip active={filter === 'all'} onClick={() => show('all')} count={fields.length}>All inputs</FilterChip>
            <FilterChip active={filter === 'disagreements'} onClick={() => show('disagreements')} count={disputes.size}>Disagreements</FilterChip>
            <FilterChip active={filter === 'skipped'} onClick={() => show('skipped')} count={skipped}>Skipped inputs</FilterChip>
            {(attention > 0 || filter === 'attention') && (
              <FilterChip active={filter === 'attention'} onClick={() => show('attention')} count={attention}>Needs attention</FilterChip>
            )}
          </div>
          {(query || filter !== 'all') && (
            <Button size="sm" variant="ghost" onClick={() => { setQuery(''); show('all'); }}>Clear filters</Button>
          )}
        </div>
      )}
      {filter === 'all' && (
        <>
          <Omissions label="Left out" items={batch.skipped} term={term} />
          <Omissions label="Blank inputs" items={batch.missing} term={term} />
        </>
      )}
      {!projects.length && (term || filter !== 'all') && <p className="text-sm">No matching inputs.</p>}
      {(term || filter !== 'all' || projects.length > PAGE_SIZE) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          {!!projects.length && <span>{start + 1}–{start + visible.length} of {projects.length} {projects.length === 1 ? 'project' : 'projects'}</span>}
          {projects.length > PAGE_SIZE && (
            <div className="flex flex-wrap gap-2 [&_button]:h-auto [&_button]:min-h-9 [&_button]:whitespace-normal">
              <Button variant="outline" size="sm" onClick={() => setPage(start / PAGE_SIZE - 1)} disabled={!start}>Previous projects</Button>
              <Button variant="outline" size="sm" onClick={() => setPage(start / PAGE_SIZE + 1)} disabled={start + visible.length === projects.length}>Next projects</Button>
            </div>
          )}
          <p className="basis-full text-muted-foreground">Review includes all selected inputs across the batch.</p>
        </div>
      )}
      <div className="grid min-w-0 grid-cols-1 gap-3" ref={list}>
        {visible.map(({ project, fields }, i) => (
          <details key={project.name} open={i === 0 || !!term || filter !== 'all' || fields.some((input) => disputes.has(input))} className="rounded-lg border bg-card px-2 wrap-anywhere sm:px-4">
            <ProjectSummary project={project} />
            <fieldset className="min-w-0 divide-y border-t" disabled={busy}>
              {fields.map((input) => (
                <ReviewField
                  key={input.field}
                  input={input}
                  value={review.decisions.get(input)}
                  current={project.before ? exportedCell(project.before, input.field) : undefined}
                  target={jump?.input === input}
                  nextConflict={conflicts ? findConflict : undefined}
                  goToReview={!conflicts && selected ? goToReview : undefined}
                  choose={(value) => {
                    choose(input, value);
                    if ((filter === 'skipped' && value !== '') || (filter === 'attention' && project.conflicts <= 1)) reveal(input);
                  }}
                />
              ))}
            </fieldset>
          </details>
        ))}
      </div>
      {error && (
        <div role="alert" className="rounded-md border p-3 text-sm wrap-anywhere">
          <p className="text-destructive">{error}</p>
          {incomplete.map(({ name, gaps }) => (
            <div key={name} className="flex flex-wrap items-center justify-between gap-2 pt-2">
              {incomplete.length > 1 && <span>{name} · {gaps}</span>}
              <Button size="sm" variant="outline" aria-label={`Review payoff for ${name}`} onClick={() => {
                const project = batch.projects.find((item) => csvNameKey(item.name) === csvNameKey(name));
                reveal(project?.fields.find((input) => input.field === 'payoff_pv'));
              }}>Review payoff</Button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
