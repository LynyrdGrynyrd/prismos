'use client';

import { useRef, type KeyboardEvent } from 'react';
import { AlertTriangle, Check, Minus, type LucideIcon } from 'lucide-react';
import { Input } from '@/shared/ui/input';
import {
  SupplyCheckAnswerSchema,
  type SupplyCheckAnswer,
  type SupplyCheckEntry,
  type SupplyCheckItem,
} from '@/modules/gates/model/supply-check';

const ANSWER: Record<SupplyCheckAnswer, { label: string; Icon: LucideIcon; iconClass: string }> = {
  yes: { label: 'Yes', Icon: Check, iconClass: 'text-emerald-600 dark:text-emerald-400' },
  no: { label: 'No', Icon: AlertTriangle, iconClass: 'text-[var(--viz-warning)]' },
  'not-applicable': { label: 'Not applicable', Icon: Minus, iconClass: 'text-muted-foreground' },
};

/** An answer as an icon and its text, never color alone. */
export function SupplyAnswerLabel({ answer }: { answer: SupplyCheckAnswer }) {
  const { label, Icon, iconClass } = ANSWER[answer];
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      <Icon className={`h-3.5 w-3.5 shrink-0 ${iconClass}`} aria-hidden="true" />
      {label}
    </span>
  );
}

/** The answers being given, by item; a note is kept only with an answer. */
export type SupplyCheckDraft = Partial<Record<SupplyCheckItem['id'], { answer: SupplyCheckAnswer; note: string }>>;

/** The answered items, in the checklist's order, with trimmed notes. */
export function supplyCheckEntries(items: readonly SupplyCheckItem[], draft: SupplyCheckDraft): SupplyCheckEntry[] {
  return items.flatMap(({ id }) => {
    const given = draft[id];
    if (!given) return [];
    const note = given.note.trim();
    return [{ item: id, answer: given.answer, ...(note ? { note } : {}) }];
  });
}

/**
 * The supply and vulnerability checklist in a gate review (G-12): each question Yes, No or Not
 * applicable; a note field opens once a question is answered, and clicking the answer again clears
 * it. Each question is one tab stop; the arrows move its answer. Unanswered questions are fine; it never blocks the decision.
 */
export function SupplyCheckFieldset({
  items,
  value,
  onChange,
}: {
  items: readonly SupplyCheckItem[];
  value: SupplyCheckDraft;
  onChange: (next: SupplyCheckDraft) => void;
}) {
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});
  if (items.length === 0) return null;

  const choose = (id: SupplyCheckItem['id'], answer: SupplyCheckAnswer | null) => {
    const { [id]: given, ...rest } = value;
    onChange(answer === null ? rest : { ...rest, [id]: { answer, note: given?.note ?? '' } });
  };
  const options = SupplyCheckAnswerSchema.options;
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, id: SupplyCheckItem['id'], index: number) => {
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = options[(index + step + options.length) % options.length]!;
    choose(id, next);
    buttons.current[`${id}:${next}`]?.focus();
  };

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-sm font-medium">Supply and Vulnerability</legend>
      {items.map(({ id, label }) => {
        const given = value[id];
        return (
          <div key={id} className="grid gap-2 sm:grid-cols-[12rem_1fr] sm:items-center">
            <span id={`supply-${id}`} className="text-sm">
              {label}
            </span>
            <div role="radiogroup" aria-labelledby={`supply-${id}`} className="flex flex-wrap gap-1.5">
              {options.map((answer, index) => {
                const selected = given?.answer === answer;
                return (
                  <button
                    key={answer}
                    ref={(button) => {
                      buttons.current[`${id}:${answer}`] = button;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    tabIndex={(given ? selected : index === 0) ? 0 : -1}
                    onClick={() => choose(id, selected ? null : answer)}
                    onKeyDown={(event) => onKeyDown(event, id, index)}
                    className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring ${
                      selected
                        ? 'border-foreground bg-foreground text-background'
                        : 'border-input bg-background text-muted-foreground hover:border-muted-foreground'
                    }`}
                  >
                    {ANSWER[answer].label}
                  </button>
                );
              })}
            </div>
            {given && (
              <Input
                aria-label={`${label} note`}
                placeholder="Note"
                value={given.note}
                onChange={(event) => onChange({ ...value, [id]: { ...given, note: event.target.value } })}
                className="h-8 text-xs sm:col-start-2"
              />
            )}
          </div>
        );
      })}
    </fieldset>
  );
}
