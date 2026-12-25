'use client';

import { Check, CheckCircle2, Clock, SkipForward, Trash2, XCircle } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/shared/ui/button';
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
import { formatDate, labelize, NO_VALUE } from '@/shared/lib/format-utils';
import { newId } from '@/shared/lib/new-id';
import { QualificationStageSchema, qualificationStepStatus } from '@/modules/projects/model';
import type { CustomerQualification, LabTrialResult, QualificationStage } from '@/modules/projects/model';
import { TrialForm } from './qualification-forms';

const RESULT_DISPLAY: Record<LabTrialResult, { Icon: LucideIcon; className: string }> = {
  pass: { Icon: CheckCircle2, className: 'text-success' },
  fail: { Icon: XCircle, className: 'text-destructive' },
  pending: { Icon: Clock, className: 'text-muted-foreground' },
};

/** Focuses the control with this data-focus-key; false when none is on the page. */
type FocusControl = (key: string) => boolean;

/** One customer: its stage stepper, its trial form when open, and its trial log. */
export function QualificationRow({
  qualification: q,
  canEdit,
  logging,
  onOpenLog,
  onCloseLog,
  onChange,
  onRemove,
  onPickStage,
  focusControl,
}: {
  qualification: CustomerQualification;
  canEdit: boolean;
  logging: boolean;
  onOpenLog: () => void;
  onCloseLog: () => void;
  onChange: (edit: (q: CustomerQualification) => CustomerQualification) => void;
  onRemove: () => void;
  onPickStage: (stage: QualificationStage) => void;
  focusControl: FocusControl;
}) {
  const current = QualificationStageSchema.options.indexOf(q.stage);
  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{q.customer}</h3>
        <div className="flex items-center gap-1">
          {canEdit && !logging && (
            <Button
              data-focus-key={`log:${q.id}`}
              size="sm"
              variant="outline"
              className="h-8"
              aria-label={`Log trial for ${q.customer}`}
              onClick={onOpenLog}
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
                  <AlertDialogAction variant="destructive" onClick={onRemove}>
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
                // A reached stage says so in words, not only with its check icon and fill.
                aria-label={`${labelize(stage)}${status === 'not-reached' ? '' : ` (${status})`}`}
                className="h-7 rounded-full px-3 text-xs"
                disabled={!canEdit}
                onClick={() => onPickStage(stage)}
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

      {logging && (
        <TrialForm
          customer={q.customer}
          onCancel={onCloseLog}
          onLog={(trial) => {
            onChange((prev) => ({ ...prev, trials: [...prev.trials, { id: newId(), ...trial }] }));
            onCloseLog();
          }}
        />
      )}

      <TrialLog
        qualification={q}
        canEdit={canEdit}
        onRemove={(trialId) => onChange((prev) => ({ ...prev, trials: prev.trials.filter((t) => t.id !== trialId) }))}
        focusControl={focusControl}
      />
    </li>
  );
}

/** The customer's trials, newest first, each removed only after a confirm. */
function TrialLog({
  qualification: q,
  canEdit,
  onRemove,
  focusControl,
}: {
  qualification: CustomerQualification;
  canEdit: boolean;
  onRemove: (trialId: string) => void;
  focusControl: FocusControl;
}) {
  const trials = [...q.trials].sort((a, b) => b.date.localeCompare(a.date));
  if (trials.length === 0) return null;
  return (
    <Table aria-label={`${q.customer} trials`} className="[&_td]:px-2 [&_td]:py-1 [&_th]:h-9 [&_th]:px-2">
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
                {/* Asks first, as removing a customer does. */}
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
                        // Remove while its trial form is open), not <body>.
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
                        <AlertDialogAction variant="destructive" onClick={() => onRemove(trial.id)}>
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
  );
}
