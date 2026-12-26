'use client';

import { useState } from 'react';
import { useStore } from '@/composition/store';
import { assumptionsDue, withAnswer, type PrismProject } from '@/modules/projects/model';
import { AssumptionBadge } from '@/modules/projects/ui/risks/AssumptionBadge';
import { Button } from '@/shared/ui/button';

/**
 * The assumptions due by this gate that nobody has tested. An answer saves at once and stays if the
 * review does not: it is a fact, not part of the decision. None of them blocks a Go.
 */
export function DueAssumptions({ project, gate }: { project: PrismProject; gate: number }) {
  const updatePrismProject = useStore((s) => s.updatePrismProject);
  // Those due when the form opened stay listed once settled, so no row moves under a double-click.
  const [dueIds] = useState(() => assumptionsDue(project, gate).map(({ id }) => id));
  const assumptions = project.assumptions ?? [];
  const listed = dueIds.flatMap((id) => assumptions.find((assumption) => assumption.id === id) ?? []);
  if (listed.length === 0) return null;
  const untested = listed.filter(({ result }) => result === undefined).length;

  const settle = (id: string, held: boolean) =>
    updatePrismProject(project.id, {
      assumptions: assumptions.map((assumption) => (assumption.id === id ? withAnswer(assumption, { held }, new Date().toISOString()) : assumption)),
    });

  return (
    <section aria-labelledby="gate-assumptions-label" className="rounded-md border p-3">
      <p id="gate-assumptions-label" className="mb-2 text-sm font-medium">
        {untested === 0 ? `Assumptions due by Gate ${gate}` : `${untested} ${untested === 1 ? 'assumption' : 'assumptions'} due by Gate ${gate}, untested`}
      </p>
      <ul className="flex flex-col gap-1.5 text-sm">
        {listed.map((assumption) => (
          // Takes the focus as its buttons go.
          <li key={assumption.id} tabIndex={-1} className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
            <span className="min-w-0 flex-[1_1_12rem]">
              {assumption.text}
              {assumption.owner && <span className="text-muted-foreground"> · {assumption.owner}</span>}
            </span>
            {assumption.result ? (
              <AssumptionBadge assumption={assumption} />
            ) : (
              <span className="flex gap-2">
                {[true, false].map((held) => (
                  <Button
                    key={String(held)}
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-6 px-2 text-xs"
                    aria-label={`${held ? 'Held up' : 'Proved wrong'}: ${assumption.text}`}
                    onClick={(event) => {
                      event.currentTarget.closest('li')?.focus();
                      settle(assumption.id, held);
                    }}
                  >
                    {held ? 'Held up' : 'Proved wrong'}
                  </Button>
                ))}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
