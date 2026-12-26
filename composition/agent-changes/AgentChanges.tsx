'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { toast } from 'sonner';
import { FACTS } from '@/composition/public-api/project-facts';
import type { AgentChange, AgentChanges as Page } from '@/composition/public-api/undo-change';
import { useStore } from '@/composition/store';
import { reloadSharedData } from '@/composition/store/reload-shared-data';
import { PENDING_CLASS, usePending } from '@/platform/auth/ui/use-pending';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { formatDate } from '@/shared/lib/format-utils';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';

/** What a change did, in words: `Development estimate $100,000 → $120,000`. */
function lineOf(change: AgentChange['changes'][number]): string {
  if (change.field === 'idea' || change.field === 'risk') return `Added the ${change.field} “${change.after.title}”`;
  if (change.field === 'aiRun') return `Added the AI scores “${change.after.name}”`;
  const { label, text } = FACTS[change.field];
  return `${label} ${text(change.before)} → ${text(change.after)}`;
}

/** The latest changes, page by page until there are `count` or no more. Null, and said, when they cannot be read. */
async function fetchChanges(projectId: string | undefined, count: number): Promise<Page | null> {
  const changes: AgentChange[] = [];
  for (;;) {
    const last = changes.at(-1);
    const query = new URLSearchParams({ ...(projectId !== undefined && { record: projectId }), ...(last && { before: last.id }) });
    const response = await fetch(`/api/dal/agent-changes${query.size > 0 ? `?${query}` : ''}`).catch(() => null);
    if (!response?.ok) {
      toast.error('Could not load what agents changed.', { id: 'agent-changes' });
      return null;
    }
    const page = (await response.json()) as Page;
    changes.push(...page.changes);
    if (!page.older || changes.length >= count) return { changes, older: page.older };
  }
}

/**
 * DB mode: what AI agents changed with a member's token, the latest first, each with Undo for whoever may do
 * the same by hand. On a project's page that project's changes, in Settings all of them. Nothing before the first.
 */
export function AgentChanges({ projectId }: { projectId?: string }) {
  const signedIn = useStore((s) => s.viewerRole !== null);
  // A new version of the project may be an agent's change, or a person's that rules out an Undo.
  const version = useStore((s) => s.prismProjects.find((p) => p.id === projectId)?.updatedAt);
  const [{ changes, older }, setList] = useState<Page>({ changes: [], older: false });
  const { pending: busy, run } = usePending();
  const section = useRef<HTMLElement>(null);

  // How many have been asked for, which every later read keeps on show, and the latest read: an earlier one that ends after it counts for nothing.
  const wanted = useRef(1);
  const reads = useRef(0);
  const read = useCallback(async () => {
    const turn = (reads.current += 1);
    const next = await fetchChanges(projectId, wanted.current);
    if (next && turn === reads.current) flushSync(() => setList(next));
    return next;
  }, [projectId]);

  useEffect(() => {
    if (signedIn) void read();
  }, [signedIn, read, version]);

  if (!signedIn || changes.length === 0) return null;

  function undo(change: AgentChange) {
    return run(async () => {
      const response = await fetch(`/api/dal/agent-changes/${change.id}/undo`, { method: 'POST' }).catch(() => null);
      const answer = (await response?.json().catch(() => null)) as { error?: string; kept?: string[] } | null | undefined;
      if (!response?.ok) toast.error(answer?.error ?? 'Could not undo the change.');
      else if (answer?.kept?.length) toast.success(`Undone, except what somebody has changed since: ${answer.kept.join(', ')}.`);
      else toast.success('Undone');
      await read();
      // The button that was pressed is gone.
      section.current?.focus({ preventScroll: true });
      if (response?.ok) await reloadSharedData(['projects', 'ideas']);
    });
  }

  function showOlder() {
    return run(async () => {
      wanted.current = changes.length + 1;
      const next = await read();
      // The button goes with the last of them.
      if (next && !next.older) section.current?.focus({ preventScroll: true });
    });
  }

  const list = (
    <section
      ref={section}
      tabIndex={-1}
      aria-label="Changed by agents"
      className="flex flex-col gap-2 rounded-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
    >
      <SectionHeader title="Changed by agents" className="mb-0" />
      <ul className="flex flex-col divide-y">
        {changes.map((change) => {
          const lines = change.changes.map(lineOf);
          // On the project's own page its name goes without saying, and an idea's is in its line.
          const project = projectId === undefined && change.changes.some(({ field }) => field !== 'idea') ? change.recordName : null;
          return (
            <li key={change.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-0 flex-[1_1_15rem] text-sm [overflow-wrap:anywhere]">
                {lines.map((line) => <p key={line}>{line}</p>)}
                <p className="text-xs text-muted-foreground">
                  {project !== null && `${project} · `}
                  {formatDate(new Date(change.at).toISOString())} · {change.tokenName}, for {change.memberName}
                  {change.undoneBy !== null && ` · Undone by ${change.undoneBy}`}
                </p>
              </div>
              {change.mayUndo && (
                <Button
                  size="sm"
                  variant="outline"
                  className={`h-7 text-xs print:hidden ${PENDING_CLASS}`}
                  aria-label={`Undo${project === null ? '' : ` in ${project}`}: ${lines.join(', ')}`}
                  aria-disabled={busy}
                  onClick={() => void undo(change)}
                >
                  Undo
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {older && (
        <Button size="sm" variant="outline" className={`self-start print:hidden ${PENDING_CLASS}`} aria-disabled={busy} onClick={() => void showOlder()}>
          Show older
        </Button>
      )}
    </section>
  );
  // On a project's page it is one card among others.
  return projectId === undefined ? list : <Card className="p-4">{list}</Card>;
}
