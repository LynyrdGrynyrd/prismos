'use client';

import { useRef } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { FieldError } from '@/shared/components/FieldError';
import type { GateCondition } from '@/modules/gates/model/gate-review';
import type { PrismProject } from '@/modules/projects/model';
import { ConditionText } from './GateConditions';

/** The "Met when" choice for a condition no customer stage meets. */
export const MARKED_MET = 'marked-met';

/** The condition being written; restating keeps an earlier condition's id. */
export interface ConditionDraft {
  text: string;
  owner: string;
  due: string;
  link: string;
  restatingId: string | null;
}

export const EMPTY_CONDITION_DRAFT: ConditionDraft = { text: '', owner: '', due: '', link: MARKED_MET, restatingId: null };

/** Whether a draft holds anything that closing the form would lose. */
export function hasConditionDraft(draft: ConditionDraft): boolean {
  return draft.text !== '' || draft.owner !== '' || draft.due !== '' || draft.link !== MARKED_MET;
}

export interface ConditionLinkOption {
  value: string;
  label: string;
  link: NonNullable<GateCondition['qualificationLink']>;
}

/**
 * A Conditional Go's conditions (G-10). The draft is the form's, so Restate in the open-conditions
 * list can fill it.
 */
export function ConditionsEditor({
  project,
  draft,
  onDraftChange,
  linkOptions,
  conditions,
  onAdd,
  onRemove,
  error,
}: {
  project: Pick<PrismProject, 'customerQualifications'>;
  draft: ConditionDraft;
  onDraftChange: (draft: ConditionDraft) => void;
  linkOptions: ConditionLinkOption[];
  conditions: GateCondition[];
  onAdd: () => void;
  onRemove: (id: string) => void;
  error: string | undefined;
}) {
  const field = useRef<HTMLInputElement>(null);
  const add = () => {
    onAdd();
    // Add condition disables as the fields clear: focus the first field for the next one.
    field.current?.focus();
  };

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-sm font-medium">Conditions</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="flex flex-col gap-1 sm:col-span-2">
          <Label htmlFor="condition-text" className="text-xs">Condition</Label>
          <Input
            ref={field}
            id="condition-text"
            value={draft.text}
            onChange={(e) => onDraftChange({ ...draft, text: e.target.value })}
            className="h-8 text-sm"
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="condition-owner" className="text-xs">Owner</Label>
          <Input
            id="condition-owner"
            value={draft.owner}
            onChange={(e) => onDraftChange({ ...draft, owner: e.target.value })}
            className="h-8 text-sm"
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="condition-due" className="text-xs">Due date</Label>
          <Input
            id="condition-due"
            type="date"
            value={draft.due}
            onChange={(e) => onDraftChange({ ...draft, due: e.target.value })}
            className="h-8 text-sm"
          />
        </div>
        {linkOptions.length > 0 && (
          <div className="flex flex-col gap-1 sm:col-span-2">
            <Label htmlFor="condition-link" className="text-xs">Met when</Label>
            <Select value={draft.link} onValueChange={(link) => onDraftChange({ ...draft, link })}>
              <SelectTrigger id="condition-link" className="h-8 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={MARKED_MET}>Marked met</SelectItem>
                {linkOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
        onClick={add}
        disabled={!draft.text.trim() || !draft.owner.trim() || !draft.due}
      >
        <Plus className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
        Add condition
      </Button>
      {/* Below the button: a new row pushes nothing under the pointer of a double-click. */}
      {conditions.length > 0 && (
        <ul aria-label="Conditions" className="flex flex-col gap-1.5">
          {conditions.map((condition) => (
            <li key={condition.id} className="flex items-center gap-2 text-sm">
              <ConditionText condition={condition} project={project} />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onRemove(condition.id)}
                aria-label={`Remove condition: ${condition.text}`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {error && <FieldError>{error}</FieldError>}
    </fieldset>
  );
}
