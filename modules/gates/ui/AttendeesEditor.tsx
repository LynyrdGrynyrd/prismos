'use client';

import { Check, Plus, Trash2 } from 'lucide-react';
import { FieldError } from '@/shared/components/FieldError';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { withSignOff, type GateReviewAttendee } from '@/modules/gates/model/gate-review';
import type { ReviewDraft, ReviewField } from '@/modules/gates/model/review-draft';

type AttendeeDraft = ReviewDraft['attendeeDraft'];

const FIELDS = [
  { key: 'name', id: 'attendee-name', label: 'Name', placeholder: 'e.g. A. Stakeholder' },
  { key: 'role', id: 'attendee-role', label: 'Role', placeholder: 'e.g. Sponsor' },
] as const;

/** Who attended a gate review, and who signed off. */
export function AttendeesEditor({
  attendees,
  draft,
  errors,
  onChange,
  onDraftChange,
  onAdd,
}: {
  attendees: GateReviewAttendee[];
  draft: AttendeeDraft;
  errors: ReadonlyMap<ReviewField, string>;
  onChange: (attendees: GateReviewAttendee[]) => void;
  onDraftChange: (draft: AttendeeDraft) => void;
  onAdd: () => void;
}) {
  const typed = draft.name.trim() !== '' && draft.role.trim() !== '';
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start gap-2">
        {FIELDS.map(({ key, id, label, placeholder }) => {
          const error = errors.get(id);
          return (
            <div key={key} className="flex min-w-32 flex-1 flex-col gap-1">
              <Label htmlFor={id} className="text-xs">{label}</Label>
              <Input
                id={id}
                value={draft[key]}
                onChange={(event) => onDraftChange({ ...draft, [key]: event.target.value })}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return;
                  event.preventDefault();
                  if (typed) onAdd();
                }}
                placeholder={placeholder}
                className="h-8 text-sm"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-error` : undefined}
              />
              {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
            </div>
          );
        })}
        <Button type="button" variant="outline" size="sm" className="mt-4" onClick={onAdd} disabled={!typed} aria-label="Add attendee">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add
        </Button>
      </div>
      {/* Below the inputs: a new row pushes nothing under the pointer of a double-click. */}
      {attendees.length > 0 && (
        <ul className="flex flex-col gap-2" aria-label="Gate review attendees">
          {attendees.map((attendee) => (
            <li key={attendee.id} className="flex items-center gap-2 rounded-md border bg-card px-3 py-2">
              <Checkbox
                id={`att-signoff-${attendee.id}`}
                checked={attendee.signedOff}
                onCheckedChange={() => onChange(attendees.map((a) => (a.id === attendee.id ? withSignOff(a, !a.signedOff, new Date().toISOString()) : a)))}
                aria-label={`${attendee.name} sign-off`}
              />
              <Label htmlFor={`att-signoff-${attendee.id}`} className="flex-1 cursor-pointer text-sm">
                <span className="font-medium">{attendee.name}</span>
                <span className="ml-2 text-xs text-muted-foreground">{attendee.role}</span>
                {attendee.signedOff && (
                  <span className="ml-2 inline-flex items-center gap-0.5 text-xs font-semibold text-success">
                    <Check className="h-3 w-3" aria-hidden="true" />
                    Signed off
                  </span>
                )}
              </Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onChange(attendees.filter((a) => a.id !== attendee.id))}
                aria-label={`Remove ${attendee.name}`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
