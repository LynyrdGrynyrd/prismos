'use client';

import { useMemo, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { toast } from 'sonner';
import { AlertTriangle, Plus, CheckSquare, Square, Check, X, Pause, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { useStore } from '@/store';
import { DEFAULT_GATE_DELIVERABLES } from '@/types/gate-review';
import type { GateReviewDecision, GateDeliverable, GateReviewAttendee } from '@/types/gate-review';
import { FIELD_LABELS, getCanvasCompletionStatus } from '@/components/prism/canvas-validation';

interface Props {
  projectId: string;
  gateNumber: number;
  onClose?: () => void;
}

interface FormValues {
  reviewDate: string;
  decision: GateReviewDecision;
  rationale: string;
  minutesSummary: string;
}

const DECISION_OPTIONS: {
  value: GateReviewDecision;
  label: string;
  icon: React.ReactNode;
  colorClass: string;
}[] = [
  {
    value: 'go',
    label: 'Go',
    icon: <Check className="h-4 w-4" aria-hidden="true" />,
    colorClass: 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  },
  {
    value: 'kill',
    label: 'Kill',
    icon: <X className="h-4 w-4" aria-hidden="true" />,
    colorClass: 'border-red-500 bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300',
  },
  {
    value: 'hold',
    label: 'Hold',
    icon: <Pause className="h-4 w-4" aria-hidden="true" />,
    colorClass: 'border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  },
  {
    value: 'recycle',
    label: 'Recycle',
    icon: <RefreshCw className="h-4 w-4" aria-hidden="true" />,
    colorClass: 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  },
];

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function buildInitialDeliverables(gateNumber: number): GateDeliverable[] {
  const gate = gateNumber as 1 | 2 | 3 | 4 | 5;
  const labels = DEFAULT_GATE_DELIVERABLES[gate] ?? [];
  return labels.map((label, i) => ({
    id: `d-${i}`,
    label,
    required: true,
    complete: false,
  }));
}

export function GateReviewForm({ projectId, gateNumber, onClose }: Props) {
  const addGateReview = useStore((s) => s.addGateReview);
  const project = useStore((s) => s.prismProjects.find((p) => p.id === projectId));

  const gate = Math.max(1, Math.min(5, gateNumber)) as 1 | 2 | 3 | 4 | 5;

  const canvasStatus = useMemo(
    () => (project ? getCanvasCompletionStatus(project, gate) : null),
    [project, gate],
  );
  const showCanvasWarning =
    canvasStatus?.scope === 'commercial-full' && !canvasStatus.complete;
  const [deliverables, setDeliverables] = useState<GateDeliverable[]>(
    buildInitialDeliverables(gate),
  );
  const [customLabel, setCustomLabel] = useState('');
  const [attendees, setAttendees] = useState<GateReviewAttendee[]>([]);
  const [attendeeName, setAttendeeName] = useState('');
  const [attendeeRole, setAttendeeRole] = useState('');

  const {
    register,
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: {
      reviewDate: todayIso(),
      decision: 'go',
      rationale: '',
      minutesSummary: '',
    },
  });

  const selectedDecision = watch('decision');

  const toggleDeliverable = (id: string) => {
    setDeliverables((prev) =>
      prev.map((d) => (d.id === id ? { ...d, complete: !d.complete } : d)),
    );
  };

  const addCustomDeliverable = () => {
    const label = customLabel.trim();
    if (!label) return;
    setDeliverables((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        label,
        required: false,
        complete: false,
      },
    ]);
    setCustomLabel('');
  };

  const addAttendee = () => {
    const name = attendeeName.trim();
    const role = attendeeRole.trim();
    if (!name || !role) return;
    setAttendees((prev) => [
      ...prev,
      { id: `att-${Date.now()}`, name, role, signedOff: false },
    ]);
    setAttendeeName('');
    setAttendeeRole('');
  };

  const toggleSignOff = (id: string) => {
    setAttendees((prev) =>
      prev.map((a) => (a.id === id ? { ...a, signedOff: !a.signedOff } : a)),
    );
  };

  const removeAttendee = (id: string) => {
    setAttendees((prev) => prev.filter((a) => a.id !== id));
  };

  const onSubmit = handleSubmit((values) => {
    addGateReview({
      projectId,
      gateNumber: gate,
      reviewDate: values.reviewDate,
      attendees,
      deliverables,
      decision: values.decision,
      rationale: values.rationale,
      minutesSummary: values.minutesSummary || undefined,
    });
    toast.success(`Gate ${gate} review recorded — decision: ${values.decision.toUpperCase()}`);
    onClose?.();
  });

  return (
    <form onSubmit={onSubmit} className="space-y-6" aria-label={`Gate ${gate} review form`}>
      {showCanvasWarning && canvasStatus && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <div>
            <p className="font-medium">Project brief incomplete for Gate {gate}.</p>
            <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-300">
              Missing: {canvasStatus.missing.map((f) => FIELD_LABELS[f.key]).join(', ')}. The brief
              informs PRISM scoring — completing it before the gate review is recommended but not
              required.
            </p>
          </div>
        </div>
      )}

      {/* 1. Date */}
      <div className="space-y-1.5">
        <Label htmlFor="review-date">Review Date</Label>
        <Input
          id="review-date"
          type="date"
          className="w-44"
          {...register('reviewDate', { required: 'Date is required' })}
        />
        {errors.reviewDate && (
          <p className="text-xs text-red-600">{errors.reviewDate.message}</p>
        )}
      </div>

      {/* 2. Decision */}
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Decision</legend>
        <Controller
          name="decision"
          control={control}
          rules={{ required: true }}
          render={({ field }) => (
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Gate decision">
              {DECISION_OPTIONS.map((opt) => {
                const isSelected = field.value === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => field.onChange(opt.value)}
                    className={`inline-flex items-center gap-1.5 rounded-md border-2 px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      isSelected
                        ? opt.colorClass
                        : 'border-border bg-background text-muted-foreground hover:border-muted-foreground'
                    }`}
                  >
                    {opt.icon}
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}
        />
        {/* Show selected decision visually for accessibility */}
        <p className="sr-only">Selected: {selectedDecision}</p>
      </fieldset>

      {/* 3. Rationale */}
      <div className="space-y-1.5">
        <Label htmlFor="rationale">
          Rationale <span className="text-red-500" aria-hidden="true">*</span>
        </Label>
        <Textarea
          id="rationale"
          rows={4}
          placeholder="Explain the basis for this gate decision (min 20 characters)..."
          {...register('rationale', {
            required: 'Rationale is required',
            minLength: { value: 20, message: 'Rationale must be at least 20 characters' },
          })}
          aria-describedby={errors.rationale ? 'rationale-error' : undefined}
        />
        {errors.rationale && (
          <p id="rationale-error" className="text-xs text-red-600" role="alert">
            {errors.rationale.message}
          </p>
        )}
      </div>

      {/* 4. Attendees */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium">Attendees &amp; Sign-Off</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {attendees.length > 0 && (
            <ul className="space-y-2" aria-label="Gate review attendees">
              {attendees.map((att) => (
                <li
                  key={att.id}
                  className="flex items-center gap-2 rounded-md border bg-card px-3 py-2"
                >
                  <Checkbox
                    id={`att-signoff-${att.id}`}
                    checked={att.signedOff}
                    onCheckedChange={() => toggleSignOff(att.id)}
                    aria-label={`${att.name} sign-off`}
                  />
                  <Label
                    htmlFor={`att-signoff-${att.id}`}
                    className="flex-1 cursor-pointer text-sm"
                  >
                    <span className="font-medium">{att.name}</span>
                    <span className="ml-2 text-xs text-muted-foreground">{att.role}</span>
                    {att.signedOff && (
                      <span className="ml-2 inline-flex items-center gap-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Signed off
                      </span>
                    )}
                  </Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeAttendee(att.id)}
                    aria-label={`Remove ${att.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[140px] flex-1">
              <Label htmlFor="attendee-name" className="text-xs">Name</Label>
              <Input
                id="attendee-name"
                value={attendeeName}
                onChange={(e) => setAttendeeName(e.target.value)}
                placeholder="e.g. A. Stakeholder"
                className="h-8 text-sm"
              />
            </div>
            <div className="min-w-[120px] flex-1">
              <Label htmlFor="attendee-role" className="text-xs">Role</Label>
              <Input
                id="attendee-role"
                value={attendeeRole}
                onChange={(e) => setAttendeeRole(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addAttendee();
                  }
                }}
                placeholder="e.g. Sponsor"
                className="h-8 text-sm"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addAttendee}
              disabled={!attendeeName.trim() || !attendeeRole.trim()}
              aria-label="Add attendee"
            >
              <Plus className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              Add
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 5. Deliverables */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium">Deliverables Checklist</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {deliverables.map((d) => (
            <div key={d.id} className="flex items-center gap-2">
              <Checkbox
                id={`del-${d.id}`}
                checked={d.complete}
                onCheckedChange={() => toggleDeliverable(d.id)}
                aria-label={d.label}
              />
              <Label
                htmlFor={`del-${d.id}`}
                className={`text-sm ${d.complete ? 'line-through text-muted-foreground' : ''}`}
              >
                {d.label}
                {d.required && (
                  <span className="ml-1 text-xs text-muted-foreground">(required)</span>
                )}
              </Label>
            </div>
          ))}

          {/* Add custom deliverable */}
          <div className="flex items-center gap-2 pt-1">
            <Input
              placeholder="Add custom deliverable..."
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCustomDeliverable();
                }
              }}
              className="h-8 text-sm"
              aria-label="Custom deliverable label"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addCustomDeliverable}
              disabled={!customLabel.trim()}
              aria-label="Add custom deliverable"
            >
              <Plus className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
              Add
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 6. Minutes */}
      <div className="space-y-1.5">
        <Label htmlFor="minutes-summary">Meeting Minutes (optional)</Label>
        <Textarea
          id="minutes-summary"
          rows={4}
          placeholder="Key discussion points, action items, attendees..."
          {...register('minutesSummary')}
        />
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-2 pt-2">
        {onClose && (
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
        )}
        <Button type="submit" className="bg-[#1e3a5f] text-white hover:bg-[#1e3a5f]/90">
          <CheckSquare className="mr-2 h-4 w-4" aria-hidden="true" />
          Record Review
        </Button>
      </div>
    </form>
  );
}
