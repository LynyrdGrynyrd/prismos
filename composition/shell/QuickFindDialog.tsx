'use client';

import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight, CircleX, ClipboardCheck, ExternalLink, Folder, Presentation, Search } from 'lucide-react';
import { useUnreadData } from '@/composition/data/ui/use-unread-data';
import { useStore } from '@/composition/store';
import type { PrismProject } from '@/modules/projects/model';
import { ProjectStatusBadge } from '@/modules/projects/ui/ProjectStatusBadge';
import { Dialog, DialogContent, DialogTitle } from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { shortcuts } from './shortcuts';
import { ALL_SCREENS, type NavItem } from './nav';

interface Result extends NavItem {
  project?: PrismProject;
}

const PAGE_SIZE = 12;
const pages: readonly Result[] = [
  { title: 'Gate meeting', href: '/portfolio/review?meeting=1', icon: Presentation, keywords: 'decisions agenda' },
  { title: 'Gate actions', href: '/portfolio/review?meeting=1&view=actions', icon: ClipboardCheck, keywords: 'follow up overdue conditions hold' },
  ...shortcuts,
  ...ALL_SCREENS,
];
const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[-\s]+/g, ' ').trim();

function matches(items: readonly Result[], query: string) {
  if (!query) return items;
  const terms = query.split(' ');
  const rank = (title: string) => title === query ? 0 : title.startsWith(query) ? 1 : 2;
  return items
    .map((item) => ({ item, title: normalize(item.title), keywords: normalize(item.keywords ?? '') }))
    .filter(({ title, keywords }) => terms.every((term) => title.includes(term) || keywords.includes(term)))
    .sort((a, b) => rank(a.title) - rank(b.title))
    .map(({ item }) => item);
}

interface Props {
  opener: HTMLElement | null;
  newTab: boolean;
  onClose: () => void;
}

export default function QuickFindDialog({ opener, newTab, onClose }: Props) {
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const navigating = useRef(false);
  const [query, setQuery] = useState('');
  const [projectPage, setProjectPage] = useState(0);
  const [selection, setSelection] = useState(0);
  const projects = useStore((s) => s.prismProjects);
  const hydrated = useStore((s) => s.isHydrated);
  const unread = useUnreadData();
  const failed = useStore((s) => s.loadFailures.includes('projects')) || unread('projects');
  const projectItems = useMemo(() => !hydrated || failed ? [] : projects.map((project) => ({
    title: project.name,
    href: '/pipeline/' + encodeURIComponent(project.id),
    keywords: [project.lead, ...project.tags].join(' '),
    icon: Folder,
    project,
  })), [projects, hydrated, failed]);

  const term = normalize(query);
  const projectMatches = useMemo(() => matches(projectItems, term), [projectItems, term]);
  const pageMatches = matches(pages, term);
  const lastPage = Math.max(0, Math.ceil(projectMatches.length / PAGE_SIZE) - 1);
  const page = Math.min(projectPage, lastPage);
  const start = page * PAGE_SIZE;
  const shown = term ? projectMatches.slice(start, start + PAGE_SIZE) : projectMatches.slice(0, 3);
  const groups = [
    { label: 'Projects', items: shown },
    { label: 'Pages', items: pageMatches },
  ];
  if (term && pageMatches.some((item) => normalize(item.title) === term)) groups.reverse();
  const results = groups.flatMap((group) => group.items);
  const selected = results[selection] ?? results[0];
  const optionId = (index: number) => listId + '-' + index;
  function status() {
    if (!hydrated) return 'Loading projects…';
    if (failed) return 'Projects unavailable';
    if (!results.length) return 'No matches. Try a shorter name or a different lead.';
    if (shown.length < projectMatches.length) {
      const range = term ? `${start + 1}–${start + shown.length}` : `Showing ${shown.length}`;
      return `${range} of ${projectMatches.length.toLocaleString()} projects`;
    }
    return `${results.length} ${results.length === 1 ? 'result' : 'results'}`;
  }

  function search(value: string, nextPage = 0) {
    setQuery(value);
    setProjectPage(nextPage);
    setSelection(0);
    if (list.current) list.current.scrollTop = 0;
    input.current?.focus();
  }

  function handleKeys(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || !selected) return;
    const current = results.indexOf(selected);
    if (event.key === 'Enter') {
      event.preventDefault();
      document.getElementById(optionId(current))?.click();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = (current + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
      setSelection(next);
      document.getElementById(optionId(next))?.scrollIntoView?.({ block: 'nearest' });
    }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent
        aria-describedby={undefined}
        className="@container top-[5dvh] max-h-[90dvh] w-[calc(100%-1rem)] translate-y-0 grid-cols-1 gap-[min(.75rem,12px)] rounded-xl bg-card px-[min(1rem,16px)] py-4 sm:max-w-xl sm:p-5 md:top-[10dvh] md:max-h-[85dvh]"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (!navigating.current) opener?.focus({ preventScroll: true });
        }}
      >
        <DialogTitle className="pr-8 text-base">
          Search<span className="@max-[16rem]:sr-only"> projects and pages</span>
        </DialogTitle>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground @max-[16rem]:hidden" />
          <Input
            ref={input}
            role="combobox"
            aria-label="Search projects and pages"
            aria-expanded
            aria-autocomplete="list"
            aria-controls={listId}
            aria-activedescendant={selected && optionId(results.indexOf(selected))}
            placeholder="Name or lead"
            title="Search by project name, lead, tag or page name"
            autoComplete="off"
            spellCheck={false}
            value={query}
            className="pl-9 pr-10 text-ellipsis @max-[16rem]:pl-2 @max-[16rem]:pr-8 @max-[16rem]:placeholder-shown:pr-2"
            onChange={(event) => search(event.target.value)}
            onKeyDown={handleKeys}
          />
          {query && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Clear search"
              className="absolute right-0 top-0 text-muted-foreground @max-[16rem]:w-8"
              onClick={() => search('')}
            >
              <CircleX />
            </Button>
          )}
        </div>
        {newTab && <p className="text-sm">Results open in a new tab to keep your edits here.</p>}
        <div className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
          <span role="status" className="flex-1 wrap-anywhere @max-[16rem]:basis-full">{status()}</span>
          {term && lastPage > 0 && (
            <>
              <Button variant="outline" size="icon" aria-label="Previous projects" disabled={page === 0} onClick={() => search(query, page - 1)}>
                <ChevronLeft />
              </Button>
              <Button variant="outline" size="icon" aria-label="Next projects" disabled={page === lastPage} onClick={() => search(query, page + 1)}>
                <ChevronRight />
              </Button>
            </>
          )}
        </div>
        <div
          id={listId}
          ref={list}
          role="listbox"
          aria-label="Results"
          className="grid max-h-[48dvh] min-w-0 auto-rows-max grid-cols-1 gap-3 overflow-y-auto overscroll-contain"
        >
          {groups.map(({ label, items }) => items.length > 0 && (
            <div key={label} role="group" aria-label={label}>
              <p aria-hidden className="mb-1 px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
              {items.map((item) => {
                const index = results.indexOf(item);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    id={optionId(index)}
                    href={item.href}
                    prefetch={false}
                    target={newTab ? '_blank' : '_self'}
                    rel={newTab ? 'noopener noreferrer' : undefined}
                    role="option"
                    tabIndex={-1}
                    aria-selected={selected === item}
                    className="flex min-h-11 items-center gap-3 rounded-md px-2 py-2 text-sm hover:bg-muted aria-selected:bg-primary/10 aria-selected:text-primary @max-[16rem]:aria-selected:outline-2 @max-[16rem]:aria-selected:-outline-offset-2"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={(event) => {
                      navigating.current = !newTab && !event.ctrlKey && !event.metaKey && !event.shiftKey &&
                        event.currentTarget.pathname !== window.location.pathname;
                      onClose();
                    }}
                  >
                    <Icon className="size-4 shrink-0 @max-[16rem]:hidden" />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 wrap-anywhere font-medium @max-[16rem]:line-clamp-none" title={item.title}>{item.title}</span>
                      {item.project && (
                        <span className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground @max-[16rem]:flex-wrap @max-[16rem]:gap-y-1">
                          <ProjectStatusBadge status={item.project.status} killReason={item.project.killReason} className="max-w-full shrink-0 px-1.5 py-0 wrap-anywhere" />
                          <span className="wrap-anywhere @min-[16rem]:truncate">{item.project.lead}</span>
                        </span>
                      )}
                    </span>
                    {newTab ? <ExternalLink className="size-4 shrink-0 @max-[16rem]:hidden" /> : selected === item && <ArrowRight className="size-4 shrink-0 @max-[16rem]:hidden" />}
                  </Link>
                );
              })}
            </div>
          ))}
        </div>
        <div className="hidden gap-4 border-t pt-3 text-xs text-muted-foreground md:flex" aria-hidden>
          <span>↑ ↓ Move</span><span>Enter Open</span><span>Esc Close</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
