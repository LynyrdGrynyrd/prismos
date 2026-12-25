'use client';

import { useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/shallow';
import { Plus } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog';
import { useStore } from '@/composition/store';
import { allows } from '@/platform/auth/permissions';
import { cn } from '@/shared/lib/utils';
import { labelize } from '@/shared/lib/format-utils';
import { newId } from '@/shared/lib/new-id';
import { QualificationStageSchema, moveQualificationStage, newQualification, stagesSkippedBy } from '@/modules/projects/model';
import type { CustomerQualification, QualificationStage } from '@/modules/projects/model';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { AddCustomerForm } from './qualification-forms';
import { QualificationRow } from './QualificationRow';

/**
 * Customer qualification: where each customer stands on the path from sample to
 * first order, and the trials run for them. Every change saves at once.
 */
export function CustomerQualificationCard({ projectId }: { projectId: string }) {
  const { project, updatePrismProject } = useStore(
    useShallow((state) => ({
      project: state.prismProjects.find((p) => p.id === projectId),
      updatePrismProject: state.updatePrismProject,
    })),
  );
  // Every change saves the project, which takes edit:projects, as the API has it.
  const canEdit = useStore((state) => allows(state.viewerRole, 'edit:projects'));
  const [adding, setAdding] = useState(false);
  const [loggingFor, setLoggingFor] = useState<string | null>(null);
  // A move that asks first: forward over stages not reached, or back.
  const [jump, setJump] = useState<{
    id: string;
    customer: string;
    from: QualificationStage;
    target: QualificationStage;
    skipped: QualificationStage[];
  } | null>(null);
  // An action that removes the focused control sends focus to the control named by its
  // data-focus-key once it renders, not to <body>.
  const card = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<string | null>(null);
  /** Focuses the control with this key; false when none is on the page. */
  const focusControl = (key: string): boolean => {
    const control = Array.from(card.current?.querySelectorAll<HTMLElement>('[data-focus-key]') ?? []).find(
      (element) => element.dataset['focusKey'] === key,
    );
    control?.focus();
    return control !== undefined;
  };
  const focusNext = (key: string) => {
    pendingFocus.current = key;
  };
  useEffect(() => {
    if (pendingFocus.current === null) return;
    focusControl(pendingFocus.current);
    pendingFocus.current = null;
  });

  if (!project) return null;
  const qualifications = project.customerQualifications ?? [];
  const empty = qualifications.length === 0 && !adding;

  const save = (next: CustomerQualification[]) =>
    updatePrismProject(projectId, { customerQualifications: next });
  const change = (id: string, edit: (q: CustomerQualification) => CustomerQualification) =>
    save(qualifications.map((q) => (q.id === id ? edit(q) : q)));
  const move = (id: string, target: QualificationStage) =>
    change(id, (prev) => moveQualificationStage(prev, target, new Date().toISOString()));
  const pickStage = (q: CustomerQualification, stage: QualificationStage) => {
    // Linked gate conditions read the stage: a move back or over stages asks first.
    const skipped = stagesSkippedBy(q, stage);
    const stages = QualificationStageSchema.options;
    if (skipped.length > 0 || stages.indexOf(stage) < stages.indexOf(q.stage)) {
      setJump({ id: q.id, customer: q.customer, from: q.stage, target: stage, skipped });
    } else {
      move(q.id, stage);
    }
  };

  return (
    <Card ref={card}>
      {/* With no customer it is its title row alone, so it takes one line of the page. */}
      <CardHeader className={cn('flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 p-4', !empty && 'pb-2')}>
        <SectionHeader title="Customer Qualification" className="mb-0 flex-1" />
        {empty && <p className="text-sm text-muted-foreground">No customers</p>}
        {canEdit && !adding && (
          <Button data-focus-key="add-customer" size="sm" variant="outline" onClick={() => setAdding(true)}>
            <Plus className="mr-1 h-4 w-4" aria-hidden="true" />
            Add customer
          </Button>
        )}
      </CardHeader>
      <CardContent className={empty ? 'hidden' : 'flex flex-col gap-4 p-4 pt-0'}>
        {adding && (
          <AddCustomerForm
            onCancel={() => {
              focusNext('add-customer');
              setAdding(false);
            }}
            onAdd={(customer) => {
              save([...qualifications, { id: newId(), ...newQualification(customer, new Date().toISOString()) }]);
              focusNext('add-customer');
              setAdding(false);
            }}
          />
        )}

        {qualifications.length > 0 && (
          <ul className="flex flex-col divide-y">
            {qualifications.map((q) => (
              <QualificationRow
                key={q.id}
                qualification={q}
                canEdit={canEdit}
                logging={loggingFor === q.id}
                onOpenLog={() => setLoggingFor(q.id)}
                onCloseLog={() => {
                  focusNext(`log:${q.id}`);
                  setLoggingFor(null);
                }}
                onChange={(edit) => change(q.id, edit)}
                onRemove={() => save(qualifications.filter((other) => other.id !== q.id))}
                onPickStage={(stage) => pickStage(q, stage)}
                focusControl={focusControl}
              />
            ))}
          </ul>
        )}

        <AlertDialog open={jump !== null} onOpenChange={(open) => !open && setJump(null)}>
          {jump && (
            <AlertDialogContent
              onCloseAutoFocus={(event) => {
                // Opened from a stage, not a trigger: Radix would focus <body>.
                event.preventDefault();
                focusControl(`stage:${jump.id}:${jump.target}`);
              }}
            >
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {jump.skipped.length > 0
                    ? `Skip ${new Intl.ListFormat('en', { type: 'conjunction' }).format(jump.skipped.map(labelize))}?`
                    : `Move ${jump.customer} back to ${labelize(jump.target)}?`}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {jump.skipped.length > 0
                    ? `${jump.customer} moves to ${labelize(jump.target)}.`
                    : `${jump.customer} moves from ${labelize(jump.from)} back to ${labelize(jump.target)}.`}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => move(jump.id, jump.target)}>
                  {jump.skipped.length > 0 ? 'Skip and move' : 'Move back'}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          )}
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
