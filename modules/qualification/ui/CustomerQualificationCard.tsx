'use client';

import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from '@/shared/lib/zod';
import { useShallow } from 'zustand/shallow';
import { Check, CheckCircle2, Clock, Plus, SkipForward, Trash2, XCircle } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/shared/ui/form';
import { Input } from '@/shared/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shared/ui/alert-dialog';
import { useStore } from '@/composition/store';
import { allows } from '@/platform/auth/permissions';
import { formatDate, labelize, NO_VALUE } from '@/shared/lib/format-utils';
import {
  LabTrialResultSchema,
  QualificationStageSchema,
  moveQualificationStage,
  qualificationStepStatus,
  stagesSkippedBy,
} from '@/modules/projects/model';
import type { CustomerQualification, LabTrial, LabTrialResult, QualificationStage } from '@/modules/projects/model';
import { SectionHeader } from '@/shared/components/SectionHeader';

const CustomerFormSchema = z.object({
  customer: z.string().trim().min(1, 'Enter a customer'),
});
type CustomerFormValues = z.infer<typeof CustomerFormSchema>;

const TrialFormSchema = z.object({
  date: z.iso.date('Enter a date'),
  grade: z.string().trim().min(1, 'Enter the grade'),
  result: LabTrialResultSchema,
  note: z.string().trim(),
});
type TrialFormValues = z.infer<typeof TrialFormSchema>;

const RESULT_DISPLAY: Record<LabTrialResult, { Icon: LucideIcon; className: string }> = {
  pass: { Icon: CheckCircle2, className: 'text-emerald-700 dark:text-emerald-400' },
  fail: { Icon: XCircle, className: 'text-red-700 dark:text-red-400' },
  pending: { Icon: Clock, className: 'text-muted-foreground' },
};

function AddCustomerForm({ onAdd, onCancel }: { onAdd: (customer: string) => void; onCancel: () => void }) {
  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(CustomerFormSchema),
    defaultValues: { customer: '' },
  });

  return (
    <Form {...form}>
      <form
        aria-label="Add customer"
        className="flex flex-wrap items-start gap-2"
        onSubmit={form.handleSubmit((values) => onAdd(values.customer))}
      >
        <FormField
          control={form.control}
          name="customer"
          render={({ field }) => (
            <FormItem className="min-w-48 flex-1">
              <FormLabel className="sr-only">Customer</FormLabel>
              <FormControl>
                <Input {...field} placeholder="Customer" autoFocus className="h-8 text-sm" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" size="sm" className="h-8">Add</Button>
        <Button type="button" size="sm" variant="ghost" className="h-8" onClick={onCancel}>Cancel</Button>
      </form>
    </Form>
  );
}

function TrialForm({
  customer,
  onLog,
  onCancel,
}: {
  customer: string;
  onLog: (trial: Omit<LabTrial, 'id'>) => void;
  onCancel: () => void;
}) {
  const form = useForm<TrialFormValues>({
    resolver: zodResolver(TrialFormSchema),
    defaultValues: { date: '', grade: '', result: 'pending', note: '' },
  });

  return (
    <Form {...form}>
      <form
        aria-label={`Log trial for ${customer}`}
        className="flex flex-wrap items-end gap-3 rounded-md border p-3"
        onSubmit={form.handleSubmit(({ note, ...trial }) => onLog(note ? { ...trial, note } : trial))}
      >
        <FormField
          control={form.control}
          name="date"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-xs">Date</FormLabel>
              <FormControl>
                <Input {...field} type="date" autoFocus className="h-8 text-sm" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="grade"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-xs">Grade</FormLabel>
              <FormControl>
                <Input {...field} className="h-8 w-36 text-sm" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="result"
          render={({ field }) => (
            <FormItem>
              <FormLabel asChild className="text-xs">
                <span>Result</span>
              </FormLabel>
              <div role="group" aria-label="Result" className="flex gap-1">
                {LabTrialResultSchema.options.map((result) => (
                  <Button
                    key={result}
                    type="button"
                    size="sm"
                    variant={field.value === result ? 'default' : 'outline'}
                    aria-pressed={field.value === result}
                    className="h-8"
                    onClick={() => field.onChange(result)}
                  >
                    {labelize(result)}
                  </Button>
                ))}
              </div>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="note"
          render={({ field }) => (
            <FormItem className="min-w-48 flex-1">
              <FormLabel className="text-xs">Note</FormLabel>
              <FormControl>
                <Input {...field} className="h-8 text-sm" />
              </FormControl>
            </FormItem>
          )}
        />
        <div className="flex gap-2">
          <Button type="submit" size="sm" className="h-8">Log trial</Button>
          <Button type="button" size="sm" variant="ghost" className="h-8" onClick={onCancel}>Cancel</Button>
        </div>
      </form>
    </Form>
  );
}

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
  // Every change saves the project, which takes edit:projects, as the API has it (D-02).
  const canEdit = useStore((state) => allows(state.viewerRole, 'edit:projects'));
  const [adding, setAdding] = useState(false);
  const [loggingFor, setLoggingFor] = useState<string | null>(null);
  // A move that asks first: forward over stages not reached, or back (B-21).
  const [jump, setJump] = useState<{
    id: string;
    customer: string;
    from: QualificationStage;
    target: QualificationStage;
    skipped: QualificationStage[];
  } | null>(null);
  // An action that removes the focused control sends focus to the control named by its
  // data-focus-key once it renders, not to <body> (B-09).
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

  const save = (next: CustomerQualification[]) =>
    updatePrismProject(projectId, { customerQualifications: next });
  const change = (id: string, edit: (q: CustomerQualification) => CustomerQualification) =>
    save(qualifications.map((q) => (q.id === id ? edit(q) : q)));
  const move = (id: string, target: QualificationStage) =>
    change(id, (prev) => moveQualificationStage(prev, target, new Date().toISOString()));

  return (
    <Card ref={card}>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
        <SectionHeader title="Customer Qualification" className="mb-0 flex-1" />
        {canEdit && !adding && (
          <Button data-focus-key="add-customer" size="sm" variant="outline" onClick={() => setAdding(true)}>
            <Plus className="mr-1 h-4 w-4" aria-hidden="true" />
            Add customer
          </Button>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {adding && (
          <AddCustomerForm
            onCancel={() => {
              focusNext('add-customer');
              setAdding(false);
            }}
            onAdd={(customer) => {
              save([
                ...qualifications,
                {
                  id: crypto.randomUUID(),
                  customer,
                  stage: 'sample-request',
                  trials: [],
                  stageHistory: [{ stage: 'sample-request', at: new Date().toISOString(), skipped: false }],
                },
              ]);
              focusNext('add-customer');
              setAdding(false);
            }}
          />
        )}

        {qualifications.length === 0 && !adding && (
          <p className="text-sm text-muted-foreground">No customers in qualification.</p>
        )}

        {qualifications.length > 0 && (
          <ul className="flex flex-col divide-y">
            {qualifications.map((q) => {
              const current = QualificationStageSchema.options.indexOf(q.stage);
              const trials = [...q.trials].sort((a, b) => b.date.localeCompare(a.date));
              return (
                <li key={q.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">{q.customer}</h3>
                    <div className="flex items-center gap-1">
                      {canEdit && loggingFor !== q.id && (
                        <Button
                          data-focus-key={`log:${q.id}`}
                          size="sm"
                          variant="outline"
                          className="h-8"
                          aria-label={`Log trial for ${q.customer}`}
                          onClick={() => setLoggingFor(q.id)}
                        >
                          Log trial
                        </Button>
                      )}
                      {canEdit && (
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button data-focus-key={`remove:${q.id}`} size="icon" variant="ghost" className="h-8 w-8" aria-label={`Remove ${q.customer}`}>
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Remove {q.customer}?</AlertDialogTitle>
                              <AlertDialogDescription>Its trial log goes too.</AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => save(qualifications.filter((other) => other.id !== q.id))}>
                                Remove
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                    </div>
                  </div>

                  <ol aria-label={`${q.customer} qualification stage`} className="flex flex-wrap gap-1.5">
                    {QualificationStageSchema.options.map((stage, i) => {
                      const status = i < current ? qualificationStepStatus(q, stage) : 'not-reached';
                      return (
                        <li key={stage}>
                          <Button
                            data-focus-key={`stage:${q.id}:${stage}`}
                            size="sm"
                            variant={i === current ? 'default' : status === 'reached' ? 'secondary' : 'outline'}
                            aria-current={i === current ? 'step' : undefined}
                            // A reached stage says so in words, not only with its check icon and fill (B-21).
                            aria-label={`${labelize(stage)}${status === 'not-reached' ? '' : ` (${status})`}`}
                            className="h-7 rounded-full px-3 text-xs"
                            disabled={!canEdit}
                            onClick={() => {
                              // Linked gate conditions read the stage: a move back or over stages asks first.
                              const skipped = stagesSkippedBy(q, stage);
                              if (skipped.length > 0 || i < current) {
                                setJump({ id: q.id, customer: q.customer, from: q.stage, target: stage, skipped });
                              } else {
                                move(q.id, stage);
                              }
                            }}
                          >
                            {status === 'reached' && <Check className="mr-1 h-3 w-3" aria-hidden="true" />}
                            {status === 'skipped' && <SkipForward className="mr-1 h-3 w-3" aria-hidden="true" />}
                            {labelize(stage)}
                            {status === 'skipped' && ' (skipped)'}
                          </Button>
                        </li>
                      );
                    })}
                  </ol>

                  {loggingFor === q.id && (
                    <TrialForm
                      customer={q.customer}
                      onCancel={() => {
                        focusNext(`log:${q.id}`);
                        setLoggingFor(null);
                      }}
                      onLog={(trial) => {
                        change(q.id, (prev) => ({ ...prev, trials: [...prev.trials, { id: crypto.randomUUID(), ...trial }] }));
                        focusNext(`log:${q.id}`);
                        setLoggingFor(null);
                      }}
                    />
                  )}

                  {trials.length > 0 && (
                    <Table aria-label={`${q.customer} trials`} className="[&_td]:px-2 [&_td]:py-2 [&_th]:h-9 [&_th]:px-2">
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Grade</TableHead>
                          <TableHead>Result</TableHead>
                          <TableHead>Note</TableHead>
                          <TableHead><span className="sr-only">Remove</span></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {trials.map((trial) => {
                          const { Icon, className } = RESULT_DISPLAY[trial.result];
                          const date = formatDate(trial.date);
                          return (
                            <TableRow key={trial.id}>
                              <TableCell className="whitespace-nowrap tabular-nums">{date}</TableCell>
                              <TableCell>{trial.grade}</TableCell>
                              <TableCell>
                                <span className={`inline-flex items-center gap-1 font-medium ${className}`}>
                                  <Icon className="h-4 w-4" aria-hidden="true" />
                                  {labelize(trial.result)}
                                </span>
                              </TableCell>
                              <TableCell className="text-muted-foreground">{trial.note ?? NO_VALUE}</TableCell>
                              <TableCell className="w-10 text-right">
                                {/* Asks first, as removing a customer does (B-21). */}
                                {canEdit && (
                                  <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                      <Button
                                        data-focus-key={`trial:${trial.id}`}
                                        size="icon"
                                        variant="ghost"
                                        className="h-7 w-7"
                                        aria-label={`Remove ${trial.grade} trial of ${date}`}
                                      >
                                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                                      </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent
                                      onCloseAutoFocus={(event) => {
                                        // Back to the trial, or once it is gone to Log trial (the customer's
                                        // Remove while its trial form is open), not <body> (B-09).
                                        event.preventDefault();
                                        if (!focusControl(`trial:${trial.id}`) && !focusControl(`log:${q.id}`)) focusControl(`remove:${q.id}`);
                                      }}
                                    >
                                      <AlertDialogHeader>
                                        <AlertDialogTitle>Remove the {trial.grade} trial of {date}?</AlertDialogTitle>
                                        <AlertDialogDescription>{q.customer} loses it from its trial log.</AlertDialogDescription>
                                      </AlertDialogHeader>
                                      <AlertDialogFooter>
                                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                                        <AlertDialogAction
                                          onClick={() =>
                                            change(q.id, (prev) => ({ ...prev, trials: prev.trials.filter((t) => t.id !== trial.id) }))
                                          }
                                        >
                                          Remove
                                        </AlertDialogAction>
                                      </AlertDialogFooter>
                                    </AlertDialogContent>
                                  </AlertDialog>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  )}
                </li>
              );
            })}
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
