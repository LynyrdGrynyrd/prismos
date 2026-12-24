'use client';

import { ecoCheckItems } from '@/modules/gates/model/eco-design';
import type { ReviewDraft, ReviewField } from '@/modules/gates/model/review-draft';
import { supplyCheckItems } from '@/modules/gates/model/supply-check';
import { LCA_STATUS_LABELS, LcaStatusSchema, type PrismProject } from '@/modules/projects/model';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Textarea } from '@/shared/ui/textarea';
import { AttendeesEditor } from './AttendeesEditor';
import { ChecklistFieldset, answeredCount } from './Checklist';
import { DeliverablesEditor } from './DeliverablesEditor';
import { Disclosure } from './Disclosure';

/**
 * What a review also keeps but no meeting reads aloud: deliverables, the supply and eco-design
 * checks, who attended and signed off, and the minutes. Each is closed and says how much is filled in.
 */
export function ReviewLists({
  project,
  gate,
  draft,
  errors,
  onChange,
  onAdd,
}: {
  project: PrismProject;
  gate: number;
  draft: ReviewDraft;
  errors: ReadonlyMap<ReviewField, string>;
  onChange: (patch: Partial<ReviewDraft>) => void;
  /** Adds the attendee or deliverable typed in full. */
  onAdd: () => void;
}) {
  const supplyItems = supplyCheckItems(gate, project.processVariant);
  const ecoItems = ecoCheckItems(project.processVariant, gate);
  const signedOff = draft.attendees.filter((a) => a.signedOff).length;
  return (
    <div className="flex flex-col gap-2">
      <Disclosure
        title="Deliverables"
        status={`${draft.deliverables.filter((d) => d.complete).length} of ${draft.deliverables.length} complete`}
      >
        <DeliverablesEditor
          deliverables={draft.deliverables}
          draft={draft.deliverableDraft}
          onChange={(deliverables) => onChange({ deliverables })}
          onDraftChange={(deliverableDraft) => onChange({ deliverableDraft })}
          onAdd={onAdd}
        />
      </Disclosure>

      {supplyItems.length > 0 && (
        <Disclosure title="Supply and Vulnerability" status={answeredCount(supplyItems, draft.supply)}>
          <ChecklistFieldset
            label="Supply and Vulnerability"
            idPrefix="supply"
            items={supplyItems}
            value={draft.supply}
            onChange={(supply) => onChange({ supply })}
          />
        </Disclosure>
      )}

      {ecoItems.length > 0 && (
        <Disclosure title="Eco-design" status={answeredCount(ecoItems, draft.eco)}>
          <ChecklistFieldset label="Eco-design" idPrefix="eco" items={ecoItems} value={draft.eco} onChange={(eco) => onChange({ eco })}>
            <div className="grid gap-x-4 gap-y-2 sm:grid-cols-[1fr_auto] sm:items-center">
              <Label htmlFor="lca-status" className="text-sm font-normal">
                LCA status
              </Label>
              {/* "Not set", as the project page says, until a status is chosen; for a project with
                  none it can be chosen again to leave the status unset. */}
              <Select value={draft.lcaStatus ?? ''} onValueChange={(value) => onChange({ lcaStatus: LcaStatusSchema.safeParse(value).data ?? null })}>
                <SelectTrigger id="lca-status" className="h-8 w-56 text-xs">
                  <SelectValue placeholder="Not set" />
                </SelectTrigger>
                <SelectContent>
                  {project.lcaStatus === undefined && <SelectItem value="unset">Not set</SelectItem>}
                  {LcaStatusSchema.options.map((status) => (
                    <SelectItem key={status} value={status}>
                      {LCA_STATUS_LABELS[status]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </ChecklistFieldset>
        </Disclosure>
      )}

      <Disclosure
        title="Attendees and Sign-Off"
        status={
          draft.attendees.length === 0
            ? 'None'
            : `${draft.attendees.length} ${draft.attendees.length === 1 ? 'attendee' : 'attendees'}, ${signedOff} signed off`
        }
      >
        <AttendeesEditor
          attendees={draft.attendees}
          draft={draft.attendeeDraft}
          errors={errors}
          onChange={(attendees) => onChange({ attendees })}
          onDraftChange={(attendeeDraft) => onChange({ attendeeDraft })}
          onAdd={onAdd}
        />
      </Disclosure>

      <Disclosure title="Meeting Minutes" status={draft.minutes.trim() ? 'Written' : 'Empty'}>
        <Textarea
          aria-label="Meeting Minutes"
          rows={4}
          placeholder="Key discussion points and action items..."
          value={draft.minutes}
          onChange={(event) => onChange({ minutes: event.target.value })}
        />
      </Disclosure>
    </div>
  );
}
