'use client';

import { useRef, type ReactNode } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { FieldError, RequiredMark } from '@/shared/components/FieldError';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import type { GateCondition } from '@/modules/gates/model/gate-review';
import {
  MARKED_MET,
  isConditionTyped,
  type ConditionDraft,
  type ConditionLinkOption,
  type ReviewField,
} from '@/modules/gates/model/review-draft';
import type { PrismProject } from '@/modules/projects/model';
import { ConditionText } from './GateConditions';

/**
 * A Conditional Go's conditions (G-10). The draft is the form's, so Restate in the open-conditions
 * list can fill it, and recording the review keeps one typed in full.
 */
export function ConditionsEditor({
  project,
  draft,
  onDraftChange,
  linkOptions,
  conditions,
  onAdd,
  onRemove,
  errors,
}: {
  project: Pick<PrismProject, 'customerQualifications'>;
  draft: ConditionDraft;
  onDraftChange: (draft: ConditionDraft) => void;
  linkOptions: readonly ConditionLinkOption[];
  conditions: GateCondition[];
  onAdd: () => void;
  onRemove: (id: string) => void;
  errors: ReadonlyMap<ReviewField, string>;
}) {
  const first = useRef<HTMLInputElement>(null);
  const add = () => {
    onAdd();
    // Add condition disables as the fields clear: focus the first field for the next one.
    first.current?.focus();
  };
  // One condition is required; once it is listed, the fields wait for another that is not.
  const required = conditions.length === 0;

  const field = (id: 'condition-text' | 'condition-owner' | 'condition-due', label: ReactNode, key: 'text' | 'owner' | 'due', className = '') => {
    const error = errors.get(id);
    return (
      <div className={`flex flex-col gap-1 ${className}`}>
        <Label htmlFor={id} className="text-xs">
          {label} {required && <RequiredMark />}
        </Label>
        <Input
          ref={key === 'text' ? first : undefined}
          id={id}
          type={key === 'due' ? 'date' : 'text'}
          value={draft[key]}
          onChange={(event) => onDraftChange({ ...draft, [key]: event.target.value })}
          className="h-8 text-sm"
          aria-required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
      </div>
    );
  };

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-sm font-medium">Conditions</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {field('condition-text', 'Condition', 'text', 'sm:col-span-2')}
        {field('condition-owner', 'Owner', 'owner')}
        {field('condition-due', 'Due date', 'due')}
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
      <Button type="button" variant="outline" size="sm" className="self-start" onClick={add} disabled={!isConditionTyped(draft)}>
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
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
    </fieldset>
  );
}
