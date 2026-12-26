'use client';

import { lazy, Suspense, useEffect, useRef, useState } from 'react';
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
import { SectionHeader } from '@/shared/components/SectionHeader';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { STATUS_TONE } from '@/shared/components/status-tone';
import { cn } from '@/shared/lib/utils';
import { formatDate, labelize, todayIso } from '@/shared/lib/format-utils';
import { newId } from '@/shared/lib/new-id';
import { useStore } from '@/composition/store';
import { allows } from '@/platform/auth/permissions';
import { gatesAhead, newAssumption, newRisk, openRisksBySeverity, type PrismProject, type ProjectRisk } from '@/modules/projects/model';
import { flushQueuedPrismProjectWrites } from '@/modules/projects/state';
import { AssumptionForm } from './AssumptionForm';
import { AssumptionList } from './AssumptionList';
import { RiskBandBadge } from './RiskBandBadge';
import { RiskForm } from './RiskForm';

const PremortemDialog = lazy(() => import('./PremortemDialog').then((mod) => ({ default: mod.PremortemDialog })));

/** What a project's page lists of what could go wrong and what must be true, and saves as one change. */
type Lists = Pick<PrismProject, 'risks' | 'assumptions'>;

/**
 * The project's risk register: open risks, most severe first, then the closed ones; and under it the
 * assumptions its gates test. Every change saves at once.
 */
export function RiskRegisterCard({ projectId }: { projectId: string }) {
  const { project, updatePrismProject } = useStore(
    useShallow((state) => ({
      project: state.prismProjects.find((p) => p.id === projectId),
      updatePrismProject: state.updatePrismProject,
    })),
  );
  // Every change saves the project, which takes edit:projects, as the API has it.
  const canEdit = useStore((state) => allows(state.viewerRole, 'edit:projects'));
  const [adding, setAdding] = useState(false);
  const [assuming, setAssuming] = useState(false);
  const [premortem, setPremortem] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [removing, setRemoving] = useState<{ list: keyof Lists; id: string; name: string } | null>(null);
  // An action that removes the focused control sends focus to the control named by its data-focus-key.
  const card = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<string | null>(null);
  // The assumption list changes without the card: this draws the card too, whose effect moves the focus.
  const [, draw] = useState(0);
  const focusNext = (key: string) => {
    pendingFocus.current = key;
    draw((count) => count + 1);
  };
  useEffect(() => {
    if (pendingFocus.current === null) return;
    const key = pendingFocus.current;
    pendingFocus.current = null;
    Array.from(card.current?.querySelectorAll<HTMLElement>('[data-focus-key]') ?? [])
      .find((element) => element.dataset['focusKey'] === key)
      ?.focus();
  });

  if (!project) return null;
  const { risks = [], assumptions = [] } = project;
  // Launched, the last gate is behind it: nothing is left to test an assumption.
  const gates = gatesAhead(project.processVariant, project.stage);
  const listed = [...openRisksBySeverity(risks), ...risks.filter((risk) => risk.status === 'closed')];
  const today = todayIso();
  const empty = risks.length === 0 && assumptions.length === 0 && !adding && !assuming;

  const save = (next: Lists) => updatePrismProject(projectId, next);
  const remove = ({ list, id }: { list: keyof Lists; id: string }) =>
    save(list === 'risks' ? { risks: risks.filter((risk) => risk.id !== id) } : { assumptions: assumptions.filter((assumption) => assumption.id !== id) });
  const closePremortem = () => {
    focusNext('premortem');
    setPremortem(false);
  };
  /** Closes a form once its list is stored. An entry a refused save took off the screen stays in the form, to save again. */
  const saveForm = async (next: Lists, close: () => void) => {
    save(next);
    const stored = await flushQueuedPrismProjectWrites();
    const shown = useStore.getState().prismProjects.find((p) => p.id === projectId);
    if (stored || (Object.keys(next) as (keyof Lists)[]).every((list) => shown?.[list] === next[list])) close();
  };
  const change = (id: string, edit: (risk: ProjectRisk) => ProjectRisk) =>
    save({ risks: risks.map((risk) => (risk.id === id ? edit(risk) : risk)) });

  return (
    <Card ref={card}>
      {/* An empty register is its title row alone, so it takes one line of the page. */}
      <CardHeader className={cn('flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 p-4', !empty && 'pb-2')}>
        <SectionHeader title="Risks and Assumptions" className="mb-0 flex-1" />
        {/* The buttons say it to whoever may add one. */}
        {empty && !canEdit && <p className="text-sm text-muted-foreground">None recorded</p>}
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <Button data-focus-key="premortem" size="sm" variant="outline" onClick={() => setPremortem(true)}>
              Premortem
            </Button>
            {!adding && (
              <Button data-focus-key="add-risk" size="sm" variant="outline" onClick={() => setAdding(true)}>
                <Plus className="mr-1 h-4 w-4" aria-hidden="true" />
                Add risk
              </Button>
            )}
            {!assuming && gates.length > 0 && (
              <Button data-focus-key="add-assumption" size="sm" variant="outline" onClick={() => setAssuming(true)}>
                <Plus className="mr-1 h-4 w-4" aria-hidden="true" />
                Add assumption
              </Button>
            )}
          </div>
        )}
      </CardHeader>
      <CardContent className={empty ? 'hidden' : 'flex flex-col gap-4 p-4 pt-0'}>
        {adding && (
          <RiskForm
            onCancel={() => {
              focusNext('add-risk');
              setAdding(false);
            }}
            onSave={(fields) =>
              saveForm({ risks: [...risks, { id: newId(), ...newRisk(fields, new Date().toISOString()) }] }, () => {
                focusNext('add-risk');
                setAdding(false);
              })
            }
          />
        )}

        {assuming && (
          <AssumptionForm
            gates={gates}
            onCancel={() => {
              focusNext('add-assumption');
              setAssuming(false);
            }}
            onSave={(fields) =>
              saveForm({ assumptions: [...assumptions, { id: newId(), ...newAssumption(fields, new Date().toISOString()) }] }, () => {
                focusNext('add-assumption');
                setAssuming(false);
              })
            }
          />
        )}

        {listed.length > 0 && (
          <div>
            <h3 className="text-xs font-medium text-muted-foreground">Risks</h3>
            <ul aria-label="Risks" className="flex flex-col divide-y">
              {listed.map((risk) => {
                const open = risk.status === 'open';
                if (editingId === risk.id) {
                  return (
                    <li key={risk.id} className="py-3">
                      <RiskForm
                        risk={risk}
                        onCancel={() => {
                          focusNext(`edit:${risk.id}`);
                          setEditingId(null);
                        }}
                        onSave={(fields) =>
                          saveForm({ risks: risks.map((r) => (r.id === risk.id ? { id: r.id, status: r.status, ...(r.agent !== undefined && { agent: r.agent }), createdAt: r.createdAt, ...fields } : r)) }, () => {
                            focusNext(`edit:${risk.id}`);
                            setEditingId(null);
                          })
                        }
                      />
                    </li>
                  );
                }
                const reviewDue = open && risk.reviewDate !== undefined && risk.reviewDate <= today;
                const DueIcon = STATUS_TONE.warning.Icon;
                return (
                  <li key={risk.id} className="flex flex-col gap-1 py-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      {/* At least 15rem for the title: on a phone the actions wrap below it. */}
                      <div className="flex min-w-0 flex-[1_1_15rem] flex-wrap items-center gap-2">
                        {open ? <RiskBandBadge risk={risk} /> : <StatusBadge tone="neutral">Closed</StatusBadge>}
                        <span className={cn('font-medium', !open && 'text-muted-foreground')}>{risk.title}</span>
                      </div>
                      {canEdit && (
                        <div className="flex gap-1">
                          <Button
                            data-focus-key={`edit:${risk.id}`}
                            size="sm"
                            variant="ghost"
                            className="h-8"
                            aria-label={`Edit ${risk.title}`}
                            // Its form would take the place of the open one, and what was typed in it.
                            disabled={editingId !== null}
                            onClick={() => setEditingId(risk.id)}
                          >
                            Edit
                          </Button>
                          <Button
                            data-focus-key={`status:${risk.id}`}
                            size="sm"
                            variant="ghost"
                            className="h-8"
                            aria-label={`${open ? 'Close' : 'Reopen'} ${risk.title}`}
                            onClick={() => {
                              change(risk.id, (r) => ({ ...r, status: open ? 'closed' : 'open' }));
                              focusNext(`status:${risk.id}`);
                            }}
                          >
                            {open ? 'Close' : 'Reopen'}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8"
                            aria-label={`Remove ${risk.title}`}
                            onClick={() => setRemoving({ list: 'risks', id: risk.id, name: risk.title })}
                          >
                            Remove
                          </Button>
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {[
                        labelize(risk.category),
                        `Likelihood ${labelize(risk.likelihood)}`,
                        `Impact ${labelize(risk.impact)}`,
                        ...(risk.owner ? [`Owner ${risk.owner}`] : []),
                        ...(risk.agent ? [`Added through ${risk.agent}`] : []),
                      ].join(' · ')}
                    </p>
                    {risk.reviewDate !== undefined &&
                      (reviewDue ? (
                        <p className={cn('flex items-center gap-1 text-xs', STATUS_TONE.warning.text)}>
                          <DueIcon className="h-3 w-3" aria-hidden="true" />
                          Review due {formatDate(risk.reviewDate)}
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground">Review {formatDate(risk.reviewDate)}</p>
                      ))}
                    {risk.mitigation && <p className="text-sm">Mitigation: {risk.mitigation}</p>}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {assumptions.length > 0 && (
          <div>
            <h3 className="text-xs font-medium text-muted-foreground">Assumptions</h3>
            <AssumptionList
              assumptions={assumptions}
              gates={gates}
              canEdit={canEdit}
              onSave={(next, close) => saveForm({ assumptions: next }, close)}
              onRemove={({ id, text }) => setRemoving({ list: 'assumptions', id, name: text })}
              focusNext={focusNext}
            />
          </div>
        )}

        <AlertDialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
          {removing && (
            <AlertDialogContent
              onCloseAutoFocus={(event) => {
                // Its Remove button is gone or kept: either way, focus lands on that list's Add button, not
                // <body>, or on the add form's first field while that form stands in the button's place.
                event.preventDefault();
                const focusAdd = (what: string) => {
                  const add = card.current?.querySelector<HTMLElement>(`[data-focus-key="add-${what}"], form[aria-label="Add ${what}"] input`);
                  add?.focus();
                  return add != null;
                };
                // Past the last gate there is no Add assumption.
                if (removing.list === 'risks' || !focusAdd('assumption')) focusAdd('risk');
              }}
            >
              <AlertDialogHeader>
                <AlertDialogTitle>Remove {removing.name}?</AlertDialogTitle>
                <AlertDialogDescription>{removing.list === 'risks' ? 'It leaves the register.' : 'It leaves the project.'}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={() => remove(removing)}>
                  Remove
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          )}
        </AlertDialog>
      </CardContent>
      {premortem && (
        <Suspense fallback={null}>
          <PremortemDialog
            onClose={closePremortem}
            onAdd={(found) => {
              const now = new Date().toISOString();
              return saveForm({ risks: [...risks, ...found.map((fields) => ({ id: newId(), ...newRisk(fields, now) }))] }, closePremortem);
            }}
          />
        </Suspense>
      )}
    </Card>
  );
}
