'use client';

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { toast } from 'sonner';
import type { AgentChange } from '@/composition/public-api/undo-change';
import { useStore } from '@/composition/store';
import { reloadSharedData } from '@/composition/store/reload-shared-data';
import { PENDING_CLASS, usePending } from '@/platform/auth/ui/use-pending';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { formatDate } from '@/shared/lib/format-utils';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';

async function fetchChanges(projectId: string | undefined): Promise<AgentChange[] | null> {
  const response = await fetch(`/api/dal/agent-changes${projectId === undefined ? '' : `?record=${encodeURIComponent(projectId)}`}`).catch(() => null);
  if (response?.ok) return (await response.json()) as AgentChange[];
  toast.error('Could not load what agents changed.', { id: 'agent-changes' });
  return null;
}

/**
 * DB mode: what AI agents changed with a member's token, the latest first, each with Undo for whoever may do
 * the same by hand. On a project's page that project's changes, in Settings all of them. Nothing before the first.
 */
export function AgentChanges({ projectId }: { projectId?: string }) {
  const signedIn = useStore((s) => s.viewerRole !== null);
  // A new version of the project may be an agent's change, or a person's that rules out an Undo.
  const version = useStore((s) => s.prismProjects.find((p) => p.id === projectId)?.updatedAt);
  const [changes, setChanges] = useState<AgentChange[]>([]);
  const { pending: busy, run } = usePending();
  const section = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!signedIn) return;
    let current = true;
    void fetchChanges(projectId).then((next) => current && next && setChanges(next));
    return () => {
      current = false;
    };
  }, [signedIn, projectId, version]);

  if (!signedIn || changes.length === 0) return null;

  function undo(change: AgentChange) {
    return run(async () => {
      const response = await fetch(`/api/dal/agent-changes/${change.id}/undo`, { method: 'POST' }).catch(() => null);
      if (response?.ok) toast.success('Undone');
      else {
        const answer = (await response?.json().catch(() => null)) as { error?: string } | null | undefined;
        toast.error(answer?.error ?? 'Could not undo the change.');
      }
      const next = await fetchChanges(projectId);
      if (next) flushSync(() => setChanges(next));
      // The button that was pressed is gone.
      section.current?.focus();
      if (response?.ok) await reloadSharedData(['projects', 'ideas']);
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
          const what = change.changes.map(({ field, after }) => `Added the ${field} “${after.title}”${field === 'risk' && projectId === undefined ? ` to ${change.recordName}` : ''}`).join(', ');
          return (
            <li key={change.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-0 flex-[1_1_15rem] text-sm [overflow-wrap:anywhere]">
                <p>{what}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDate(new Date(change.at).toISOString())} · {change.tokenName}, for {change.memberName}
                  {change.undoneBy !== null && ` · Undone by ${change.undoneBy}`}
                </p>
              </div>
              {change.mayUndo && (
                <Button
                  size="sm"
                  variant="outline"
                  className={`h-7 text-xs print:hidden ${PENDING_CLASS}`}
                  aria-label={`Undo: ${what}`}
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
    </section>
  );
  // On a project's page it is one card among others.
  return projectId === undefined ? list : <Card className="p-4">{list}</Card>;
}
