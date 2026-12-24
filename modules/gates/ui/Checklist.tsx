'use client';

import type { ReactNode } from 'react';
import { AlertTriangle, Check, Minus, type LucideIcon } from 'lucide-react';
import { Input } from '@/shared/ui/input';
import { ChecklistAnswerSchema, type ChecklistAnswer, type ChecklistDraft, type ChecklistItem } from '@/modules/gates/model/checklist';
import { RadioPills } from './RadioPills';

const ANSWER: Record<ChecklistAnswer, { label: string; Icon: LucideIcon; iconClass: string }> = {
  yes: { label: 'Yes', Icon: Check, iconClass: 'text-success' },
  no: { label: 'No', Icon: AlertTriangle, iconClass: 'text-warning' },
  'not-applicable': { label: 'Not applicable', Icon: Minus, iconClass: 'text-muted-foreground' },
};

/** An answer as an icon and its text, never color alone. */
export function ChecklistAnswerLabel({ answer }: { answer: ChecklistAnswer }) {
  const { label, Icon, iconClass } = ANSWER[answer];
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      <Icon className={`h-3.5 w-3.5 shrink-0 ${iconClass}`} aria-hidden="true" />
      {label}
    </span>
  );
}

const OPTIONS = ChecklistAnswerSchema.options.map((answer) => ({ value: answer, label: ANSWER[answer].label }));

/** "2 of 7 answered". */
export function answeredCount(items: readonly ChecklistItem[], draft: ChecklistDraft): string {
  return `${items.filter(({ id }) => draft[id]).length} of ${items.length} answered`;
}

/**
 * A gate checklist (supply and vulnerability, G-12; eco-design, G-13): each question Yes, No or Not
 * applicable; a note field opens once a question is answered, and clicking the answer again clears
 * it. Unanswered questions are fine; it never blocks the decision. `children` follow the questions
 * inside the group.
 */
export function ChecklistFieldset({
  label,
  idPrefix,
  items,
  value,
  onChange,
  children,
}: {
  label: string;
  idPrefix: string;
  items: readonly ChecklistItem[];
  value: ChecklistDraft;
  onChange: (next: ChecklistDraft) => void;
  children?: ReactNode;
}) {
  const choose = (id: string, answer: ChecklistAnswer | null) => {
    const { [id]: given, ...rest } = value;
    onChange(answer === null ? rest : { ...rest, [id]: { answer, note: given?.note ?? '' } });
  };

  return (
    <fieldset aria-label={label} className="flex flex-col gap-3">
      {items.map(({ id, label: question }) => {
        const given = value[id];
        return (
          <div key={id} className="grid gap-x-4 gap-y-2 sm:grid-cols-[1fr_auto] sm:items-center">
            <span id={`${idPrefix}-${id}`} className="text-sm">
              {question}
            </span>
            <RadioPills
              clearable
              aria-labelledby={`${idPrefix}-${id}`}
              options={OPTIONS}
              value={given?.answer ?? null}
              onChange={(answer) => choose(id, answer)}
            />
            {given && (
              <Input
                aria-label={`${question} note`}
                placeholder="Note"
                value={given.note}
                onChange={(event) => onChange({ ...value, [id]: { ...given, note: event.target.value } })}
                className="h-8 text-xs sm:col-span-2"
              />
            )}
          </div>
        );
      })}
      {children}
    </fieldset>
  );
}
