'use client';

import { useEffect, useRef } from 'react';
import { Plus } from 'lucide-react';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/composition/store';
import { allows } from '@/platform/auth/permissions';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { Button } from '@/shared/ui/button';
import { BucketTargetsCard } from './BucketTargetsCard';
import { ObjectiveCard } from './ObjectiveCard';
import { ObjectiveDialog } from './ObjectiveDialog';

/** The strategy page (S-06): the portfolio's objectives and key results, and its bucket targets. */
export function StrategyPage() {
  const { objectives, projects } = useStore(
    useShallow((s) => ({ objectives: s.objectives, projects: s.prismProjects })),
  );
  const canEdit = useStore((s) => allows(s.viewerRole, 'edit:portfolio-config'));
  const addButton = useRef<HTMLButtonElement>(null);
  // A link to /strategy#objective-… opened in a new tab or reloaded arrives before the cards do,
  // after the browser's own fragment scroll: scroll once they are there (S-08).
  const scrolled = useRef(false);
  const hasObjectives = objectives.length > 0;
  useEffect(() => {
    if (scrolled.current || !hasObjectives) return;
    scrolled.current = true;
    const id = window.location.hash.slice(1);
    if (id.startsWith('objective-')) document.getElementById(id)?.scrollIntoView({ block: 'start' });
  }, [hasObjectives]);

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="strategy-objectives" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <SectionHeader id="strategy-objectives" title="Objectives" className="mb-0 flex-1" />
          {canEdit && (
            <ObjectiveDialog
              trigger={
                <Button ref={addButton}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add Objective
                </Button>
              }
            />
          )}
        </div>
        {objectives.length === 0 ? (
          <p className="text-sm text-muted-foreground">No objectives yet.</p>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {objectives.map((objective) => (
              <ObjectiveCard
                key={objective.id}
                objective={objective}
                projects={projects}
                onDeleted={() => addButton.current?.focus()}
              />
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="strategy-buckets" className="flex flex-col gap-3">
        <SectionHeader id="strategy-buckets" title="Strategic Bucket Targets" className="mb-0" />
        <BucketTargetsCard />
      </section>
    </div>
  );
}
