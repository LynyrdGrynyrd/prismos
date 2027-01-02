'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import { isActiveProject, type PrismProject } from '@/modules/projects/model';
import { hasPermission } from '@/platform/auth/permissions';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { FieldError } from '@/shared/components/FieldError';
import { DiscardDraftConfirm } from '@/shared/components/DiscardDraftConfirm';
import { formatDate, todayIso } from '@/shared/lib/format-utils';
import { newId } from '@/shared/lib/new-id';
import { sha256Hex } from '@/shared/lib/sha256';
import * as z from '@/shared/lib/zod';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/shared/ui/alert-dialog';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { assignmentPreview, CapacityPlanSchema, lastDay, mondayOf, type Assignment, type CapacityPerson, type CapacityPlan } from '@/modules/portfolio/model/capacity';
import type { PortfolioView } from '@/modules/portfolio/model/prism-portfolio';

export type CapacityEdit =
  | { kind: 'person'; record?: CapacityPerson }
  | { kind: 'assignment'; record?: Assignment; moveTo?: Pick<Assignment, 'personId' | 'monday'> };

const selectClass = 'h-10 w-full min-w-0 rounded-md border border-input bg-background px-2 text-base md:text-sm';

type Preview = ReturnType<typeof assignmentPreview>;

function balance(hours: number) {
  return hours < 0 ? `${-hours} h short` : `${hours} h left`;
}

function AssignmentFields({ work, people, projects, preview, moving }: {
  moving: Assignment | undefined;
  preview: Preview;
  work: Assignment | undefined;
  people: CapacityPerson[];
  projects: PrismProject[];
}) {
  const open = projects.filter(isActiveProject);
  return (
    <>
      {moving && (
        <div className="rounded-md border p-3 text-sm">
          <strong>{open.find((project) => project.id === moving.projectId)?.name}</strong>
          <p>From {people.find((person) => person.id === moving.personId)?.name} · {moving.hours} h/week</p>
          <p>{formatDate(moving.monday)} – {formatDate(lastDay(moving))}</p>
          <input type="hidden" name="projectId" value={moving.projectId} />
        </div>
      )}
      <div className="grid min-w-0 gap-2">
        <Label htmlFor="person">Person</Label>
        <select id="person" name="personId" required className={selectClass} defaultValue={work?.personId ?? ''}
          aria-invalid={preview?.impact === null} aria-describedby={preview?.impact === null ? 'assignment-overlap' : undefined}>
          <option value="" disabled>Choose a person</option>
          {people.map((person) => {
            const option = preview?.options.get(person.id);
            return (
              <option key={person.id} value={person.id}>
                {person.name}{option && ' · ' + (option.overlap ? 'Already assigned' : balance(option.remaining) + ' at peak')}
                {person.role && ' · ' + person.role} · {person.availableHours} h/week
              </option>
            );
          })}
        </select>
        {preview?.impact === null && (
          <FieldError id="assignment-overlap">This person is already assigned to that project in one of these weeks. Choose another person or different weeks.</FieldError>
        )}
      </div>
      {!moving && <div className="grid min-w-0 gap-2">
        <Label htmlFor="project">Project</Label>
        <select id="project" name="projectId" className={selectClass} required
          defaultValue={open.find((project) => project.id === work?.projectId)?.id ?? ''}>
          <option value="" disabled>Choose an open project</option>
          {open.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
        </select>
      </div>}
      <div className="grid grid-cols-1 gap-2">
        <Label htmlFor="monday">First Monday</Label>
        <Input className="min-w-0 @max-[12rem]:px-1" id="monday" name="monday" required type="date" min="2000-01-03" max="2099-12-31" step={7}
          defaultValue={work?.monday ?? mondayOf(todayIso())} />
      </div>
      <div className="grid grid-cols-1 gap-4 @min-[14rem]:grid-cols-2">
        <div className="grid grid-cols-1 gap-2">
          <Label htmlFor="weeks">Weeks</Label>
          <Input id="weeks" name="weeks" required type="number" min={1} max={52} defaultValue={work?.weeks ?? 1} />
        </div>
        <div className="grid grid-cols-1 gap-2">
          <Label htmlFor="hours">Hours per week</Label>
          <Input id="hours" name="hours" required type="number" min={1} max={168} defaultValue={work?.hours} />
        </div>
      </div>
    </>
  );
}

const roster = z.array(z.object({ id: z.string().min(1), name: z.string().trim() }));

async function planningNames(signal: AbortSignal) {
  const response = await fetch('/api/dal/members', { signal, cache: 'no-store' });
  if (!response.ok) throw new Error('Team unavailable');
  // Directory accounts can default to an email address when no display name was supplied.
  const members = roster.parse(await response.json()).filter(({ name }) => name && !name.includes('@'));
  return Promise.all(members.map(async ({ id, name }) => {
    // Recognize a renamed member without putting the account ID in a shared plan or export.
    const bytes = new TextEncoder().encode('pippin:capacity:' + id);
    return { id: await sha256Hex(bytes), name };
  }));
}

function TeamMember({ people, prefill }: { people: CapacityPerson[]; prefill: (name: string) => void }) {
  const [members, setMembers] = useState<Awaited<ReturnType<typeof planningNames>> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void planningNames(controller.signal)
      .then((list) => { if (!controller.signal.aborted) setMembers(list); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);
  if (failed) return <p role="status">Team unavailable. Enter a name below.</p>;
  const planned = new Set(people.map(({ id }) => id));
  const options = members?.filter(({ id }) => !planned.has(id));
  if (options?.length === 0) return null;
  return (
    <div className="grid min-w-0 gap-2">
      <Label htmlFor="team-member">Team member</Label>
      <select id="team-member" name="teamMember" className={selectClass} defaultValue="" disabled={!options}
        onChange={(event) => prefill(options?.find(({ id }) => id === event.target.value)?.name ?? '')}>
        <option value="">{options ? 'Enter a name manually' : 'Loading members…'}</option>
        {options?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select>
    </div>
  );
}

function PersonFields({ person, people }: { person: CapacityPerson | undefined; people: CapacityPerson[] }) {
  const directorId = useStore((s) => s.viewerRole && hasPermission(s.viewerRole, 'manage:users') ? s.viewer?.id : null);
  const [name, setName] = useState(person?.name ?? '');
  return (
    <>
      {!person && directorId && <TeamMember key={directorId} people={people} prefill={setName} />}
      <div className="grid grid-cols-1 gap-2">
        <Label htmlFor="person-name">Name</Label>
        <Input id="person-name" name="name" maxLength={100} required value={name} onChange={(event) => setName(event.target.value)} />
      </div>
      <div className="grid grid-cols-1 gap-2">
        <Label htmlFor="person-role">Role</Label>
        <Input id="person-role" name="role" maxLength={100} defaultValue={person?.role} />
      </div>
      <div className="grid grid-cols-1 gap-2">
        <Label htmlFor="available">Available hours per week</Label>
        <Input id="available" name="available" required type="number" min={0} max={168} defaultValue={person?.availableHours} />
      </div>
    </>
  );
}

function replace<T extends { id: string }>(records: T[], next: T): T[] {
  return records.some((record) => record.id === next.id)
    ? records.map((record) => record.id === next.id ? next : record)
    : [...records, next];
}

function assignmentFromForm(data: FormData, id: string): Assignment {
  return {
    id, personId: String(data.get('personId') ?? ''), projectId: String(data.get('projectId') ?? ''),
    monday: String(data.get('monday')), weeks: Number(data.get('weeks')), hours: Number(data.get('hours')),
  };
}

type Impact = NonNullable<NonNullable<Preview>['impact']>;

function AssignmentImpact({ peak, project, resolved, introduced, ongoing, shortBefore, shortAfter }: Impact) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-md border bg-card p-3 text-sm tabular-nums">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">Peak week of {formatDate(peak.monday)}</span>
        <StatusBadge tone={peak.short ? 'warning' : 'success'}>
          {peak.short ? `${peak.short} h short` : 'Within capacity'}
        </StatusBadge>
      </div>
      <span className="wrap-anywhere">{peak.person.name} · {project.name}</span>
      <span>{peak.needed} h needed · {peak.person.availableHours} h available</span>
      {(shortBefore > 0 || shortAfter > 0) && (
        <span>Shortage {shortBefore} h → {shortAfter} h across affected weeks</span>
      )}
      {(resolved > 0 || introduced > 0 || ongoing > 0) && (
        <div className="mt-1 flex flex-wrap gap-2">
          {resolved > 0 && <StatusBadge tone="success">{resolved} {resolved === 1 ? 'clash' : 'clashes'} resolved</StatusBadge>}
          {ongoing > 0 && <StatusBadge tone="warning">{ongoing} ongoing {ongoing === 1 ? 'clash' : 'clashes'}</StatusBadge>}
          {introduced > 0 && <StatusBadge tone="warning">{introduced} new {introduced === 1 ? 'clash' : 'clashes'}</StatusBadge>}
        </div>
      )}
    </div>
  );
}

function WeeklyImpact({ weeks, expanded }: Pick<Impact, 'weeks'> & { expanded: boolean }) {
  return (
    <details open={expanded} className="min-w-0 rounded-md border bg-card text-sm">
      <summary className="cursor-pointer p-3 font-medium text-primary">Weekly impact</summary>
      <div role="region" aria-label="Hours before and after by week" tabIndex={0}
        className="max-h-[35dvh] overflow-y-auto border-t tabular-nums focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
        <ul className="divide-y">
          {weeks.map(({ monday, person, before, after }) => (
            <li key={monday + person.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <div className="min-w-0 wrap-anywhere">
                <p className="font-medium">{person.name}{person.role && <span className="block text-xs font-normal text-muted-foreground">{person.role}</span>}</p>
                <p className="text-xs text-muted-foreground">{formatDate(monday)} · {person.availableHours} h available</p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span aria-hidden="true">{before} h → {after} h</span>
                <span className="sr-only">{before} hours before, {after} hours after</span>
                <StatusBadge tone={after > person.availableHours ? 'warning' : 'success'}>
                  {balance(person.availableHours - after)}
                </StatusBadge>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}

export default function CapacityEditor({ edit, base, projects, close, returnFocus }: {
  edit: CapacityEdit;
  base: PortfolioView | null;
  projects: PrismProject[];
  close: () => void;
  returnFocus: () => void;
}) {
  const [recordId] = useState(() => edit.record?.id ?? newId());
  const moving = edit.kind === 'assignment' && edit.moveTo ? edit.record : undefined;
  const initial = edit.kind === 'assignment' && edit.record ? { ...edit.record, ...edit.moveTo } : undefined;
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [changed, setChanged] = useState(false);
  const [discard, setDiscard] = useState(false);
  const plan = useMemo(() => base?.settings.capacityPlan ?? { people: [], assignments: [] }, [base]);
  const preview = useMemo(() => draft ? assignmentPreview(plan, projects, draft) : null, [plan, projects, draft]);
  const save = useStore((s) => s.saveCapacityPlan);
  const title = moving ? 'Move assignment' : edit.record ? 'Edit ' + edit.kind : edit.kind === 'person' ? 'Add person' : 'Assign work';
  const invalidMove = !!moving && (!preview?.impact || !draft || (draft.personId === moving.personId && draft.monday === moving.monday
    && draft.weeks === moving.weeks && draft.hours === moving.hours));
  const cancel = () => {
    if (busy) return;
    if (changed) setDiscard(true);
    else close();
  };

  async function persist(next: CapacityPlan, message: string) {
    if (busy) return;
    const parsed = CapacityPlanSchema.safeParse(next);
    if (!parsed.success) {
      setError(parsed.error.issues[0]!.message);
      return;
    }
    setBusy(true);
    if (await save(parsed.data, base)) {
      toast.success(message);
      close();
    } else {
      setError('Staffing could not be saved. Check the latest plan before retrying.');
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (invalidMove) return;
    const data = new FormData(event.currentTarget);
    const id = String(data.get('teamMember') ?? '') || recordId;
    if (edit.kind === 'person') {
      const person = { id, name: String(data.get('name')), role: String(data.get('role')), availableHours: Number(data.get('available')) };
      const people = edit.record ? replace(plan.people, person) : [...plan.people, person];
      void persist({ ...plan, people }, 'Person saved');
    } else {
      const work = assignmentFromForm(data, id);
      void persist({ ...plan, assignments: replace(plan.assignments, work) }, moving ? 'Assignment moved' : 'Assignment saved');
    }
  }

  const remove = () => {
    if (edit.kind === 'person') {
      void persist({ ...plan, people: plan.people.filter((p) => p.id !== edit.record?.id) }, 'Person removed');
    } else {
      void persist({ ...plan, assignments: plan.assignments.filter((work) => work.id !== edit.record?.id) }, 'Assignment removed');
    }
  };
  const assigned = edit.kind === 'person' && plan.assignments.some((work) => work.personId === edit.record?.id);

  return (
    <Dialog open onOpenChange={(open) => { if (!open) cancel(); }}>
      <DialogContent className="grid-cols-1 max-sm:px-3" aria-describedby={undefined} onCloseAutoFocus={(event) => {
        event.preventDefault();
        returnFocus();
      }}>
        <DialogHeader><DialogTitle className="pr-8 wrap-anywhere">{title}</DialogTitle></DialogHeader>
        <form onSubmit={submit} onChange={(event) => {
          setChanged(true);
          setError('');
          if (edit.kind === 'assignment') {
            setDraft(assignmentFromForm(new FormData(event.currentTarget), recordId));
          }
        }} className="@container grid min-w-0 grid-cols-1 gap-4 wrap-anywhere">
          {edit.kind === 'person'
            ? <PersonFields person={edit.record} people={plan.people} />
            : <AssignmentFields work={initial} moving={moving} people={plan.people} projects={projects} preview={preview} />}
          {edit.kind === 'assignment' && (
            <div role="status" aria-atomic="true" className="min-w-0 empty:hidden">
              {preview?.impact && <AssignmentImpact {...preview.impact} />}
            </div>
          )}
          {preview?.impact && <WeeklyImpact weeks={preview.impact.weeks} expanded={!!moving} />}
          {error && <FieldError>{error}</FieldError>}
          <DialogFooter>
            {edit.record && !assigned && !moving && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button type="button" variant="outline" className="sm:mr-auto" disabled={busy}>Remove</Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Remove this {edit.kind}?</AlertDialogTitle>
                    <AlertDialogDescription>This removes the {edit.kind} from the staffing plan.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction variant="destructive" onClick={remove}>Remove {edit.kind}</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
            <Button type="button" variant="outline" onClick={cancel} disabled={busy}>Cancel</Button>
            <Button type="submit" className="h-auto min-h-10 whitespace-normal" disabled={busy || preview?.impact === null || invalidMove}>Save {moving ? 'move' : edit.kind}</Button>
          </DialogFooter>
        </form>
        <DiscardDraftConfirm open={discard} onOpenChange={setDiscard} title="Discard staffing changes?" onDiscard={close} />
      </DialogContent>
    </Dialog>
  );
}
